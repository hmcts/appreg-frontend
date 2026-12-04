import { createHash } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import {
  ReadableStream,
  TransformStream,
  WritableStream,
} from 'node:stream/web';
import { runInNewContext } from 'node:vm';

describe('node-gyp tar compatibility patch', () => {
  const streams = { ReadableStream, TransformStream, WritableStream };
  const originalStreams = Object.fromEntries(
    Object.keys(streams).map((key) => [
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    ]),
  );
  beforeAll(() => Object.assign(globalThis, streams));
  afterAll(() => {
    for (const [key, descriptor] of Object.entries(originalStreams)) {
      if (descriptor) {
        Object.defineProperty(globalThis, key, descriptor);
      } else {
        Reflect.deleteProperty(globalThis, key);
      }
    }
  });
  const installPath = resolve('node_modules/node-gyp/lib/install.js');
  const nativeRequire = createRequire(installPath);
  const tar = nativeRequire('tar') as {
    create: (
      options: { cwd: string; file: string; gzip: boolean },
      files: string[],
    ) => Promise<void>;
  };
  let directory: string;
  let archive: Buffer;

  beforeEach(async () => {
    directory = mkdtempSync(join(tmpdir(), 'appreg-gyp-test-'));
    mkdirSync(join(directory, 'node-24.22.2'));
    writeFileSync(
      join(directory, 'node-24.22.2', 'node.h'),
      '// synthetic header\n',
    );
    writeFileSync(join(directory, 'node-24.22.2', 'ignored.txt'), 'excluded');
    const file = join(directory, 'headers.tgz');
    await tar.create({ cwd: directory, file, gzip: true }, ['node-24.22.2']);
    archive = readFileSync(file);
  });

  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  function install(mode: 'success' | 'checksum' | 'download') {
    const gyp = {
      opts: {},
      devDir: join(directory, 'cache'),
      package: { installVersion: 11 },
      commands: { remove: jest.fn().mockResolvedValue(undefined) },
    };
    const download = jest.fn((_gyp: unknown, url: string) => {
      if (url.endsWith('SHASUMS256.txt')) {
        const digest =
          mode === 'checksum'
            ? '0'.repeat(64)
            : createHash('sha256').update(archive).digest('hex');
        return Promise.resolve({
          status: 200,
          text: () =>
            Promise.resolve(`${digest}  node-v24.22.2-headers.tar.gz\n`),
        });
      }
      const body =
        mode === 'download'
          ? Readable.from(
              (async function* () {
                yield await Promise.resolve(archive.subarray(0, 16));
                throw new Error('synthetic download failure');
              })(),
            )
          : Readable.from([archive]);
      return Promise.resolve({ status: 200, body });
    });
    const module = { exports: undefined as unknown };
    const noop = () => undefined;
    runInNewContext(readFileSync(installPath, 'utf8'), {
      module,
      process,
      Buffer,
      require: (name: string) => {
        if (name === './download') {
          return { download };
        }
        if (name === './log') {
          return {
            verbose: noop,
            silly: noop,
            error: noop,
            warn: noop,
            stdout: noop,
          };
        }
        return nativeRequire(name);
      },
    });
    const run = module.exports as (
      config: typeof gyp,
      versions: string[],
    ) => Promise<void>;
    return { result: run(gyp, ['24.22.2']), gyp, download };
  }

  it('extracts downloaded headers into an empty cache and validates their checksum', async () => {
    const { result, gyp, download } = install('success');
    await result;
    expect(readFileSync(join(gyp.devDir, '24.22.2', 'node.h'), 'utf8')).toBe(
      '// synthetic header\n',
    );
    expect(
      readFileSync(join(gyp.devDir, '24.22.2', 'installVersion'), 'utf8'),
    ).toBe('11\n');
    expect(() =>
      readFileSync(join(gyp.devDir, '24.22.2', 'ignored.txt')),
    ).toThrow();
    expect(download).toHaveBeenCalledTimes(2);
    expect(gyp.commands.remove).not.toHaveBeenCalled();
  });

  it('rejects an incorrect archive checksum', async () => {
    const { result, gyp } = install('checksum');
    await expect(result).rejects.toThrow('not match remote');
    expect(gyp.commands.remove).toHaveBeenCalledWith(['24.22.2']);
  });

  it('propagates a failed download and rolls back', async () => {
    const { result, gyp } = install('download');
    await expect(result).rejects.toThrow('synthetic download failure');
    expect(gyp.commands.remove).toHaveBeenCalledWith(['24.22.2']);
  });
});
