import type { Page } from 'puppeteer';

import { entry, entryId, list, listId } from './a11y.fixtures';

export interface Scenario {
  name: string;
  path: string;
  heading: string;
  ready: string;
  state?: Record<string, unknown>;
  responses?: Record<string, { status: number; body: unknown }>;
  exercise?: (page: Page) => Promise<void>;
  error?: string;
}
const root = `/applications-list/${listId}`;
const paymentState = {
  row: {
    rowId: 'test-fee',
    paymentReference: 'TEST',
    paymentStatus: 'Due',
    statusDateRaw: '2026-01-01',
  },
};
export const scenarios: Scenario[] = [
  {
    name: 'Notifications: outstanding lists (ARCPOC-2028)',
    path: '/notifications',
    heading: 'Notifications',
    ready: 'app-notifications table',
    responses: {
      '/application-lists': {
        status: 200,
        body: {
          content: [
            {
              ...list,
              description: 'Synthetic long list '.repeat(8),
              location: 'Synthetic test court '.repeat(6),
            },
          ],
          pageNumber: 0,
          pageSize: 20,
          totalElements: 21,
          elementsOnPage: 1,
        },
      },
    },
    exercise: async (page) => {
      const link = 'a[routerlink="/notifications"]';
      expect(
        await page.$eval(
          `${link} .moj-notification-badge [aria-hidden]`,
          (el) => el.textContent,
        ),
      ).toBe('21');
      expect(
        await page.$eval(link, (el) => el.getAttribute('aria-current')),
      ).toBe('page');
      await page.focus('app-notifications thead button');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() =>
        document
          .querySelector('app-notifications th[aria-sort="ascending"]')
          ?.textContent?.includes('Court or location'),
      );
      await page.waitForNetworkIdle();
      expect(new URL(page.url()).search).toBe('');
      await page.click('app-notifications a[aria-label="Page 2"]');
      await page.waitForFunction(
        () =>
          document
            .querySelector('app-notifications a[aria-label="Page 2"]')
            ?.getAttribute('aria-current') === 'page',
      );
      await page.waitForNetworkIdle();
      expect(new URL(page.url()).pathname).toBe('/notifications');
      expect(new URL(page.url()).search).toBe('');
      for (const width of [1440, 320]) {
        await page.setViewport({ width, height: 900 });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
      }
      await page.focus('app-notifications tbody a');
      expect(
        await page.$eval(
          'app-notifications tbody a',
          (el) => document.activeElement === el,
        ),
      ).toBe(true);
    },
  },
  {
    name: 'Notifications: empty state (ARCPOC-2028)',
    path: '/notifications',
    heading: 'Notifications',
    ready: 'app-notifications',
    responses: {
      '/application-lists': {
        status: 200,
        body: {
          content: [],
          pageNumber: 0,
          pageSize: 20,
          totalElements: 0,
          elementsOnPage: 0,
        },
      },
    },
  },
  {
    name: 'Notifications: retry after failure (ARCPOC-2028)',
    path: '/notifications',
    heading: 'Notifications',
    ready: '#retry-notifications',
    error: 'app-notifications .govuk-error-summary',
    responses: { '/application-lists': { status: 503, body: {} } },
  },

  {
    name: 'Applications: closed-row action alignment (ARCPOC-2043)',
    path: '/applications',
    heading: 'Applications',
    ready: 'select#status',
    responses: {
      '/application-list-entries': {
        status: 200,
        body: {
          content: ['Test', 'Synthetic application title '.repeat(6)].map(
            (applicationTitle, index) => ({
              ...entry,
              id: `00000000-0000-4000-8000-00000000000${index + 2}`,
              applicationTitle,
              status: 'CLOSED',
              date: '2026-01-01',
              isFeeRequired: false,
              isResulted: true,
            }),
          ),
          pageNumber: 0,
          pageSize: 10,
          totalElements: 2,
          elementsOnPage: 2,
        },
      },
    },
    exercise: async (page) => {
      await page.select('select#status', 'closed');
      await page.click('app-applications button[type="submit"]');
      const selector = 'a[aria-label^="Update notes, row"]';
      await page.waitForSelector(selector);

      for (const width of [1440, 375]) {
        await page.setViewport({ width, height: 900 });
        const offsets = await page.$$eval(selector, (buttons) =>
          buttons.map((button) => {
            const statusCell = button.closest('td')!.previousElementSibling!;
            const range = document.createRange();
            range.selectNodeContents(statusCell);
            const text = range.getBoundingClientRect();
            const bounds = button.getBoundingClientRect();
            return Math.abs(
              bounds.top + bounds.height / 2 - (text.top + text.height / 2),
            );
          }),
        );
        expect(offsets).toHaveLength(2);
        offsets.forEach((offset) => expect(offset).toBeLessThanOrEqual(3));
      }

      await page.focus(selector);
      expect(
        await page.$eval(
          selector,
          (button) => button === document.activeElement,
        ),
      ).toBe(true);
      expect(
        await page.$eval(selector, (button) => button.getAttribute('href')),
      ).toBe(`${root}/update-notes/${entryId}`);
    },
  },
  {
    name: 'Fees: search',
    path: '/reference-data/fees',
    heading: 'Fees',
    ready: 'input#reference',
  },
  {
    name: 'Fees: results',
    path: '/reference-data/fees',
    heading: 'Fees',
    ready: 'input#reference',
    exercise: async (page) => {
      await page.click('app-reference-fees button[type="submit"]');
      await page.waitForSelector('#reference-fees tbody tr');
      await page.focus('#reference-fees th:nth-child(3) button');
      await page.keyboard.press('Enter');
      await page.waitForFunction(
        () =>
          document
            .querySelector('#reference-fees th:nth-child(3)')
            ?.getAttribute('aria-sort') === 'ascending',
      );
      expect(
        await page.$eval('#reference-fees', (table) => table.textContent),
      ).toContain('£0.00');
      expect(
        await page.$eval('#reference-fees', (table) => table.textContent),
      ).toContain('Not available');
    },
  },
  {
    name: 'Fees: validation',
    path: '/reference-data/fees',
    heading: 'Fees',
    ready: 'input#reference',
    error: '.govuk-error-summary',
    exercise: async (page) => {
      await page.type('input#reference', 'TOOLONGREFERENCE');
      await page.click('app-reference-fees button[type="submit"]');
      await page.waitForSelector('.govuk-error-summary');
    },
  },
  {
    name: 'Sign in',
    path: '/login',
    heading: 'Sign in',
    ready: 'app-login h1',
  },
  {
    name: 'Forbidden',
    path: '/forbidden',
    heading: 'You do not have permission to access this page',
    ready: '#forbidden-heading',
  },
  {
    name: 'Internal error',
    path: '/internal-error',
    heading: 'There is a problem with the service',
    ready: 'h1[role="alert"]',
  },
  {
    name: 'Not found',
    path: '/page-not-found',
    heading: 'Page not found',
    ready: 'h1[role="alert"]',
  },
  {
    name: 'Application lists',
    path: '/applications-list',
    heading: 'Applications list',
    ready: 'app-applications-list form',
  },
  {
    name: 'Application lists: date range',
    path: '/applications-list',
    heading: 'Applications list',
    ready: 'app-applications-list form',
    exercise: async (page) => {
      await page.click('app-applications-list-form summary');
      await page.locator('#dateFrom-day').click();
      await page.type('#dateFrom-day', '10');
      await page.type('#dateFrom-month', '11');
      await page.type('#dateFrom-year', '2026');
      await page.type('#dateTo-day', '1');
      await page.type('#dateTo-month', '11');
      await page.type('#dateTo-year', '2026');
      expect(
        await page.$eval(
          '#dateFrom-day',
          (input) => (input as HTMLInputElement).value,
        ),
      ).toBe('10');
      expect(
        await page.$eval(
          '#date-day',
          (input) => (input as HTMLInputElement).disabled,
        ),
      ).toBe(true);
    },
  },
  {
    name: 'Application lists: date range validation',
    path: '/applications-list',
    heading: 'Applications list',
    ready: 'app-applications-list form',
    error: '#dateTo-error',
    exercise: async (page) => {
      await page.click('app-applications-list-form summary');
      await page.locator('#dateFrom-day').click();
      await page.type('#dateFrom-day', '10');
      await page.type('#dateFrom-month', '11');
      await page.type('#dateFrom-year', '2026');
      await page.locator('#search').click();
      await page.waitForSelector('#dateTo-error', { visible: true });
      await page.click('app-error-summary a[href="#dateTo-day"]');
      expect(
        await page.$eval(
          '#dateTo-day',
          (input) => input === document.activeElement,
        ),
      ).toBe(true);
    },
  },
  {
    name: 'List details',
    path: root,
    heading: 'Applications list',
    ready: 'app-application-detail a[href$="/create-entry"]',
  },
  {
    name: 'Create list',
    path: '/applications-list/create',
    heading: 'Create new applications list',
    ready: 'app-applications-list #create',
  },
  {
    name: 'Create entry',
    path: `${root}/create-entry`,
    heading: 'Create new entry',
    ready: 'app-applications-list-entry-create form',
  },
  {
    name: 'Edit entry',
    path: `${root}/update-entry/${entryId}`,
    heading: 'Applications list entry update',
    ready: 'app-applications-list-entry-detail form',
  },
  {
    name: 'Delete list',
    path: `${root}/delete`,
    heading: 'Check the application list and entries before deleting',
    ready: 'app-applications-list-delete app-sortable-table tbody tr',
    responses: {
      [`/application-lists/${listId}/entries`]: {
        status: 200,
        body: {
          content: [
            {
              ...entry,
              sequenceNumber: 1,
              applicationTitle: 'Synthetic title ' + 'SYNTHETIC'.repeat(12),
            },
          ],
          pageNumber: 0,
          pageSize: 100,
          totalElements: 1,
          elementsOnPage: 1,
        },
      },
    },
    exercise: async (page) => {
      await page.setViewport({ width: 320, height: 900 });

      expect(
        await page.$eval(
          'app-applications-list-delete tbody tr',
          (row) => row.getBoundingClientRect().height,
        ),
      ).toBeLessThan(300);

      const frameSelector =
        'app-applications-list-delete .app-sortable-table__frame';

      const sizes = await page.$eval(frameSelector, (frame) => ({
        scrollWidth: frame.scrollWidth,
        clientWidth: frame.clientWidth,
      }));
      expect(sizes.scrollWidth).toBeGreaterThan(sizes.clientWidth);

      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(320);

      await page.focus(frameSelector);
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(
        (selector) => (document.querySelector(selector)?.scrollLeft ?? 0) > 0,
        {},
        frameSelector,
      );

      const lastCellVisible = await page.$eval(frameSelector, (frame) => {
        frame.scrollLeft = frame.scrollWidth;
        const lastCell = frame.querySelector(
          'tbody tr:first-child > :last-child',
        )!;
        return (
          lastCell.getBoundingClientRect().right <=
          frame.getBoundingClientRect().right + 1
        );
      });
      expect(lastCellVisible).toBe(true);
    },
    state: {
      listRow: {
        ...list,
        location: list.courtName,
        entries: list.entriesCount,
      },
    },
  },
  ...['create-entry', `update-entry/${entryId}`].map((segment) => ({
    name: `Payment reference (${segment})`,
    path: `${root}/${segment}/change-payment-reference`,
    heading: 'Change payment reference',
    ready: '#paymentReference',
    state: paymentState,
  })),
  {
    name: 'Bulk upload',
    path: `${root}/bulk-upload`,
    heading: 'Bulk upload applications',
    ready: '#file-upload-1',
  },
  {
    name: 'Result selected',
    path: `${root}/result-selected`,
    heading: 'Result applications',
    ready: 'app-result-selected table',
    state: {
      resultingApplications: [
        {
          id: entryId,
          sequenceNumber: '1',
          applicant: 'Synthetic organisation',
          respondent: '',
          title: 'Test application',
        },
      ],
    },
  },
  {
    name: 'Reports',
    path: '/reports',
    heading: 'Reports',
    ready: '#report-duration',
  },
];
const deleteListScenario = scenarios.find(
  (item) => item.name === 'Delete list',
)!;
const entriesPath = `/application-lists/${listId}/entries`;
scenarios.push(
  {
    ...deleteListScenario,
    name: 'Delete list: empty list',
    ready: 'app-applications-list-delete .govuk-button--warning:not(:disabled)',
    responses: {
      [entriesPath]: {
        status: 200,
        body: {
          content: [],
          pageNumber: 0,
          pageSize: 100,
          totalElements: 0,
          elementsOnPage: 0,
        },
      },
    },
    exercise: async (page) => {
      expect(await page.$('app-applications-list-delete table')).toBeNull();
      expect(
        await page.$eval('[role="status"]', (element) => element.textContent),
      ).toContain('This application list has no entries.');
    },
  },
  {
    ...deleteListScenario,
    name: 'Delete list: entries load failure',
    ready: '#retry-entries',
    responses: {
      [entriesPath]: {
        status: 500,
        body: { detail: 'Synthetic entries load failure' },
      },
    },
    error: '.govuk-error-summary',
    exercise: async (page) => {
      expect(await page.$('app-applications-list-delete table')).toBeNull();
      expect(
        await page.$eval(
          '.govuk-button--warning',
          (element) => (element as HTMLButtonElement).disabled,
        ),
      ).toBe(true);
      await page.focus('.govuk-error-summary a');
      await page.keyboard.press('Enter');
      expect(await page.evaluate(() => document.activeElement?.id)).toBe(
        'retry-entries',
      );
    },
  },
);
for (const [name, button] of [
  ['Create list', 'app-applications-list #create'],
  [
    'Create entry',
    'app-applications-list-entry-create > form > .govuk-button-group button[type="submit"]',
  ],
  [
    'Edit entry',
    'app-applications-list-entry-detail > form > .govuk-button-group button[type="submit"]',
  ],
]) {
  const scenario = scenarios.find((item) => item.name === name)!;
  scenarios.push({
    ...scenario,
    name: `${name}: validation errors`,
    exercise: async (page) => {
      await page.waitForSelector(`${button}:not(:disabled)`, { visible: true });
      if (name === 'Edit entry') {
        await page.waitForSelector('#applicant-org-name', { visible: true });
        await page.$eval('#applicant-org-name', (element) => {
          const input = element as HTMLInputElement;
          input.focus();
          input.select();
        });
        await page.keyboard.press('Backspace');
        await page.waitForFunction(() => {
          const input = document.querySelector<HTMLInputElement>(
            '#applicant-org-name',
          );
          return (
            input?.value === '' &&
            input.closest('app-text-input')?.classList.contains('ng-invalid')
          );
        });
      }
      await page.click(button);
    },
    error: '.govuk-error-summary',
  });
}
scenarios.push({
  ...scenarios.find((item) => item.name === 'Reports')!,
  name: 'Reports: validation errors',
  exercise: async (page) => {
    await page.click('#report-duration');
    await page.waitForSelector('#list-date-from-day', { visible: true });
    await page.waitForSelector('app-reports > .govuk-button-group button', {
      visible: true,
    });
    await page.click('app-reports > .govuk-button-group button');
    await page.waitForSelector('#list-date-from-error', { visible: true });
    await page.type('#list-date-from-day', '1');
    await page.type('#list-date-from-month', '1');
    await page.type('#list-date-from-year', '2025');
    await page.waitForFunction(() => {
      const day = document.querySelector('#list-date-from-day');
      return (
        day?.closest('app-date-input')?.classList.contains('ng-valid') ===
          true && day.getAttribute('aria-invalid') === 'true'
      );
    });
  },
  error: '.govuk-error-summary',
});
scenarios.push({
  ...scenarios.find((item) => item.ready === '#paymentReference')!,
  name: 'Payment reference: validation error',
  exercise: async (page) => {
    await page.type('#paymentReference', '1234567890123456');
    await page.click('app-payment-reference-edit button');
  },
  error: '#paymentReference-error',
});
scenarios.push({
  ...scenarios.find((item) => item.name === 'Edit entry')!,
  name: 'Edit entry: load failure',
  responses: {
    [`/application-lists/${listId}/entries/${entryId}`]: {
      status: 500,
      body: { detail: 'Synthetic entry load failure' },
    },
  },
  error: '.govuk-error-summary',
});
