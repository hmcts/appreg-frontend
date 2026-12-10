import type { Server } from 'node:http';

import { jest } from '@jest/globals';
import { Browser, HTTPRequest, Page, launch } from 'puppeteer';

import { startStaticSpaServer } from './a11y.server';

// Run after yarn build; exercises actual keyboard activation and route recreation.
describe('Recent reports in a browser', () => {
  let browser: Browser;
  let page: Page;
  let server: Server;
  let baseUrl: string;
  let listRequests = 0;
  let generationRequests = 0;
  const downloaded: string[] = [];
  const browserFailures: string[] = [];
  const reports = [
    {
      id: 'report-one',
      type: 'FEES_REPORT',
      completedAt: '2026-10-07T12:30:00Z',
    },
    {
      id: 'report-two',
      type: 'FEES_REPORT',
      completedAt: '2026-10-07T11:30:00Z',
    },
  ];

  async function waitForMenu(selector: string): Promise<void> {
    try {
      await page.waitForSelector(selector);
    } catch (cause) {
      // This page uses synthetic reports only. Exclude headers, cookies and URL queries.
      const dom = await page
        .evaluate(() => ({
          path: location.pathname,
          readyState: document.readyState,
          bodyClasses: document.body.className,
          recentReports:
            document.querySelector(
              'section[aria-labelledby="recent-reports-heading"]',
            )?.outerHTML ?? null,
        }))
        .catch(() => ({ unavailable: true }));
      throw new Error(
        `Recent reports menu unavailable: ${JSON.stringify(
          {
            selector,
            listRequests,
            generationRequests,
            browserFailures: browserFailures.slice(-20),
            dom,
          },
          null,
          2,
        )}`,
        { cause },
      );
    }
  }

  beforeAll(async () => {
    ({ server, baseUrl } = await startStaticSpaServer());
    browser = await launch({
      headless: true,
      downloadBehavior: { policy: 'deny' },
    });
    page = await browser.newPage();
    page.on('pageerror', (error) => {
      browserFailures.push(`Page error: ${String(error)}`);
    });
    page.on('console', (message) => {
      if (message.type() === 'error') {
        browserFailures.push(`Console error: ${message.text()}`);
      }
    });
    page.on('requestfailed', (request) => {
      browserFailures.push(
        `Failed ${request.method()} ${new URL(request.url()).pathname}: ${request.failure()?.errorText}`,
      );
    });
    page.on('response', (response) => {
      if (response.status() >= 400) {
        browserFailures.push(
          `HTTP ${response.status()} ${new URL(response.url()).pathname}`,
        );
      }
    });
    // File saving is covered by unit/API tests. Suppress native downloads here to avoid
    // Chrome's pending-download quit dialog while checking keyboard and navigation behaviour.
    await page.evaluateOnNewDocument(() => {
      HTMLAnchorElement.prototype.click = () => undefined;
    });
    page.setDefaultTimeout(5_000);
    await page.setRequestInterception(true);
    const handleRequest = async (request: HTTPRequest): Promise<void> => {
      const path = new URL(request.url()).pathname;
      if (request.method() === 'POST' && path.startsWith('/reports/')) {
        generationRequests++;
      }
      if (path === '/reports/jobs') {
        listRequests++;
        await request.respond({
          contentType: 'application/json',
          body: JSON.stringify(reports),
        });
      } else if (path.endsWith('/download')) {
        downloaded.push(path);
        await request.respond({
          contentType: 'text/csv',
          body: 'Report\nCSV\n',
        });
      } else if (['fetch', 'xhr'].includes(request.resourceType())) {
        await request.respond({
          contentType: 'application/json',
          body: path === '/app/config' ? '{}' : '[]',
        });
      } else {
        await request.continue();
      }
    };
    page.on('request', (request) => {
      void handleRequest(request);
    });
  });

  afterAll(async () => {
    await page?.close();
    await browser?.close();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  });

  it('identifies reports, supports keyboard re-download and survives navigation and refresh', async () => {
    await page.goto(`${baseUrl}/applications`);
    await page.waitForSelector('a[routerlink="/reports"]');
    await page.click('a[routerlink="/reports"]');
    const row = '#recent-reports-heading + p + table tbody tr';
    const toggle = `${row}:first-child .moj-button-menu__toggle-button`;
    const download = `${row}:first-child button.moj-button-menu__item`;

    await waitForMenu(toggle);

    const rows = await page.$$eval(row, (elements) =>
      elements.map((element) => element.textContent),
    );
    expect(rows[0]).toContain('Fees');
    expect(rows[0]).toContain('7 Oct 2026 at 13:30');
    expect(rows[1]).toContain('7 Oct 2026 at 12:30');

    await page.focus(toggle);
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${toggle}[aria-expanded="true"]`);

    await page.focus(download);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() =>
      document
        .querySelector(
          'section[aria-labelledby="recent-reports-heading"] [role="status"]',
        )
        ?.textContent?.includes('has downloaded'),
    );
    expect(downloaded).toEqual(['/reports/jobs/report-one/download']);
    const initialLists = listRequests;
    await page.click('a[routerlink="/applications"]');
    await page.waitForSelector('#recent-reports-heading', { hidden: true });
    await page.click('a[routerlink="/reports"]');
    await waitForMenu(toggle);
    expect(listRequests).toBeGreaterThan(initialLists);
    await page.focus(toggle);
    await page.keyboard.press('Enter'); // Open select
    await page.waitForSelector(`${toggle}[aria-expanded="true"]`);
    await page.focus(download);
    await page.keyboard.press('Enter'); // Activate Download
    await page.waitForFunction(() =>
      document
        .querySelector(
          'section[aria-labelledby="recent-reports-heading"] [role="status"]',
        )
        ?.textContent?.includes('has downloaded'),
    );
    expect(downloaded).toHaveLength(2);
    await page.reload();
    await waitForMenu(toggle);
    expect(generationRequests).toBe(0);
  });

  it('includes browser failures and report DOM while preserving the original wait error', async () => {
    browserFailures.length = 0;
    await page.setContent(
      '<section aria-labelledby="recent-reports-heading"><h2 id="recent-reports-heading">Recent reports</h2><p>Diagnostic fixture</p></section>',
    );
    page.emit('pageerror', new Error('Diagnostic menu initialization error'));
    await page
      .addScriptTag({ url: `${baseUrl}/missing-menu-diagnostic.js` })
      .catch(() => undefined);
    // Chromium blocks port 1 without contacting a service.
    await page
      .addScriptTag({
        url: 'http://127.0.0.1:1/blocked-menu-diagnostic.js?omit-this-query',
      })
      .catch(() => undefined);

    const cause = new Error('Diagnostic selector timeout');
    const wait = jest
      .spyOn(page, 'waitForSelector')
      .mockRejectedValueOnce(cause);
    try {
      const failure = waitForMenu('.missing-menu');
      await expect(failure).rejects.toHaveProperty('cause', cause);
      for (const text of [
        'Diagnostic menu initialization error',
        'Console error:',
        'HTTP 404 /missing-menu-diagnostic.js',
        'Failed GET /blocked-menu-diagnostic.js:',
        'Diagnostic fixture',
        'listRequests',
      ]) {
        await expect(failure).rejects.toThrow(text);
      }
      await expect(failure).rejects.not.toThrow('omit-this-query');
    } finally {
      wait.mockRestore();
    }
  });
});
