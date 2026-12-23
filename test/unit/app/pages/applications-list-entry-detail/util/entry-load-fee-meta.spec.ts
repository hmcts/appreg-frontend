import {
  codeFeeMeta,
  feeDetailsDiffer,
  savedFeeMeta,
} from '@components/applications-list-entry-detail/util/entry-load-fee-meta';
import { ApplicationCodeGetDetailDto, EntryGetDetailDto } from '@openapi';

const code = {
  feeReference: 'CODE',
  feeAmount: { value: 999, currency: 'GBP' },
  offsiteFeeReference: 'CODE-OFF',
} as ApplicationCodeGetDetailDto;

describe('entry load fee metadata', () => {
  it('maps code metadata including absent fields', () => {
    expect(codeFeeMeta(code)).toEqual({
      feeReference: 'CODE',
      feeDescription: null,
      feeAmount: { value: 999, currency: 'GBP' },
      offsiteFeeReference: 'CODE-OFF',
      offsiteFeeDescription: null,
      offsiteFeeAmount: null,
    });
  });

  it('prefers saved entry fees and converts pounds to pence, including zero', () => {
    expect(
      savedFeeMeta(
        {
          fees: [
            { reference: 'OFF', value: 2, offsite: true },
            { reference: 'MAIN', value: 0 },
          ],
        } as EntryGetDetailDto,
        code,
      ),
    ).toEqual({
      feeReference: 'MAIN',
      feeDescription: null,
      feeAmount: { value: 0, currency: 'GBP' },
      offsiteFeeReference: 'OFF',
      offsiteFeeDescription: null,
      offsiteFeeAmount: { value: 200, currency: 'GBP' },
    });
  });

  it.each([undefined, []])(
    'uses code metadata when saved fees are %s',
    (fees) => {
      const metadata = savedFeeMeta({ fees } as EntryGetDetailDto, code);

      expect(metadata).toEqual(codeFeeMeta(code));
      expect(feeDetailsDiffer(metadata, code)).toBe(false);
    },
  );
});

describe('feeDetailsDiffer', () => {
  const entry = {
    fees: [
      { reference: 'MAIN', value: 10.12 },
      { reference: 'OFFSITE', value: 0, offsite: true },
    ],
  } as EntryGetDetailDto;
  const linkedCode: ApplicationCodeGetDetailDto = {
    ...code,
    feeReference: 'MAIN',
    feeAmount: { value: 1012 },
    offsiteFeeReference: 'OFFSITE',
    offsiteFeeAmount: { value: 0 },
  };

  it.each([
    ['main reference', { feeReference: 'MAIN-UPDATED' }],
    ['main amount', { feeAmount: { value: 1013 } }],
    ['off-site reference', { offsiteFeeReference: 'OFFSITE-UPDATED' }],
    ['off-site amount', { offsiteFeeAmount: { value: 2050 } }],
  ])('detects a change to the %s alone', (_field, change) => {
    const updatedCode = { ...linkedCode, ...change };

    expect(
      feeDetailsDiffer(savedFeeMeta(entry, updatedCode), updatedCode),
    ).toBe(true);
  });

  it.each([undefined, '   '])(
    'detects a missing main fee reference (%p) when the amounts match',
    (reference) => {
      const mainFeeOnly = { ...entry, fees: [{ reference, value: 10.12 }] };

      expect(
        feeDetailsDiffer(savedFeeMeta(mainFeeOnly, linkedCode), linkedCode),
      ).toBe(true);
    },
  );

  it('detects a missing reference on a saved off-site fee worth zero', () => {
    const entryWithUnreferencedOffsiteFee = {
      ...entry,
      fees: [
        { reference: 'MAIN', value: 10.12 },
        { value: 0, offsite: true },
      ],
    };

    expect(
      feeDetailsDiffer(
        savedFeeMeta(entryWithUnreferencedOffsiteFee, linkedCode),
        linkedCode,
      ),
    ).toBe(true);
  });

  it('treats a blank saved reference and an absent code reference as equal', () => {
    const mainFeeOnly = {
      ...entry,
      fees: [{ reference: '   ', value: 10.12 }],
    };
    const codeWithoutReference = { ...linkedCode, feeReference: undefined };

    expect(
      feeDetailsDiffer(
        savedFeeMeta(mainFeeOnly, codeWithoutReference),
        codeWithoutReference,
      ),
    ).toBe(false);
  });

  it('matches decimal pounds and zero against equivalent pence amounts', () => {
    expect(feeDetailsDiffer(savedFeeMeta(entry, linkedCode), linkedCode)).toBe(
      false,
    );
  });

  it('ignores an off-site fee configured on the code when the entry has no off-site fee', () => {
    const mainFeeOnly = {
      ...entry,
      fees: [{ reference: 'MAIN', value: 10.12 }],
    };

    expect(
      feeDetailsDiffer(savedFeeMeta(mainFeeOnly, linkedCode), linkedCode),
    ).toBe(false);
  });
});
