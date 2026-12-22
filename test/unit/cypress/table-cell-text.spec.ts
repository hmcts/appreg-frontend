import { TableSearch } from '../../../cypress/support/helper/table/TableSearch';
import { tableCellText } from '../../../cypress/support/utils/TableCellText';

jest.mock(
  '../../../cypress/support/pageobjects/generic/table/TableElement',
  () => ({ TableElement: {} }),
);
jest.mock('../../../cypress/support/helper/table/TableNavigation', () => ({
  TableNavigation: {},
}));
jest.mock('../../../cypress/support/utils/TestDataGenerator', () => ({
  TestDataGenerator: { parseValue: (value: string) => value },
}));

describe('contextual date table values', () => {
  function cell(markup: string): HTMLTableCellElement {
    const element = document.createElement('th');
    element.innerHTML = markup;
    return element;
  }

  it.each(['Today', '1 day ago', '30 days ago', 'Scheduled'])(
    'reads the exact date independently of the %s annotation',
    (age) => {
      const element = cell(
        `<app-application-list-age><strong class="contextual-date__date">21 Dec 2026</strong><span class="contextual-date__age">${age}</span></app-application-list-age>`,
      );
      expect(tableCellText(element)).toBe('21 Dec 2026');
      const row = {
        find: () => ({ get: () => element }),
      } as unknown as JQuery<HTMLElement>;
      expect(
        TableSearch.rowMatchesValues(
          row,
          { Date: '21 Dec 2026' },
          { Date: 0 },
          'Lists',
          false,
        ),
      ).toBe(true);
      expect(
        TableSearch.rowMatchesValues(
          row,
          { Date: '1 Dec 2026' },
          { Date: 0 },
          'Lists',
          false,
        ),
      ).toBe(false);
    },
  );

  it.each([
    [
      '<app-application-list-age>21 Dec 2026</app-application-list-age>',
      '21 Dec 2026',
    ],
    ['<span>OPEN</span>', 'OPEN'],
    ['<span>Some</span> description', 'Some description'],
    ['', ''],
  ])('preserves ordinary cell values: %s', (markup, expected) => {
    expect(tableCellText(cell(markup))).toBe(expected);
  });
});
