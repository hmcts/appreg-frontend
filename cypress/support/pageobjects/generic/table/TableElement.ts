import { TableSearch } from '../../../../support/helper/table/TableSearch';
import { StringUtils } from '../../../utils/StringUtils';

type TableRow = JQuery<HTMLElement> | Cypress.Chainable<JQuery<HTMLElement>>;

export class TableElement {
  private static readonly tableHeaderSelector = 'thead th';
  private static readonly tableBodyRowSelector = 'tbody tr';
  private static readonly checkboxSelector = 'input[type="checkbox"]';
  private static readonly menuContainerSelector =
    'ul[role="list"], ul[role="menu"], .dropdown-menu, .actions-menu';
  private static readonly mojMenuToggleSelector =
    '.moj-button-menu__toggle-button';
  private static readonly captionMenuItemSelector = '.moj-button-menu__item';
  private static readonly paginationNavSelector =
    'nav[role="navigation"][aria-label*="agination"]';
  private static readonly paginationClassSelector =
    '.pagination, [class*="pagination"]';
  private static readonly pageLinkSelector = 'a[aria-label^="Page "]';
  private static readonly activePageLinkSelector =
    'a[aria-current="page"][aria-label^="Page "]';
  private static readonly rowLinkSelector = 'a, button[role="link"]';

  /**
   * Finds a table by its caption text or returns the first table if no caption provided
   * @param caption Optional caption text of the table
   */
  static findTable(
    caption?: string,
  ): Cypress.Chainable<JQuery<HTMLTableElement>> {
    if (caption) {
      return cy
        .contains('caption', caption, { matchCase: false })
        .parent('table');
    }
    return cy.get('table').first();
  }

  /**
   * @deprecated Use findTable() instead
   */
  static findTableByCaption(
    caption: string,
  ): Cypress.Chainable<JQuery<HTMLTableElement>> {
    return this.findTable(caption);
  }

  /**
   * Gets table headers from a table
   * @param tableCaption Optional caption text of the table. If not provided, uses first table.
   */
  static getTableHeaders(
    tableCaption?: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return this.findTable(tableCaption).find(this.tableHeaderSelector);
  }

  /**
   * Gets all rows from table body
   * @param tableCaption Optional caption text of the table. If not provided, uses first table.
   */
  static getTableRows(
    tableCaption?: string,
  ): Cypress.Chainable<JQuery<HTMLTableRowElement>> {
    return this.findTable(tableCaption).find(this.tableBodyRowSelector);
  }

  private static getRowActionCell(
    row: TableRow,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    const rowQuery = Cypress.isCy(row) ? row : cy.wrap(row);
    return rowQuery.find('td').last();
  }

  /**
   * Gets a button in a table row by its text
   * @param row The table row element
   * @param buttonText The text of the button to find
   */
  static getButtonInRow(
    row: TableRow,
    buttonText: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return this.getRowActionCell(row)
      .find('button, a')
      .filter((_, el) => {
        const toggleLabel = el.matches(this.mojMenuToggleSelector)
          ? el
              .closest('[data-module="moj-button-menu"]')
              ?.getAttribute('data-button-text')
          : undefined;
        const actualText = StringUtils.normalizeText(
          toggleLabel ?? Cypress.$(el).text(),
        );
        const expectedText = StringUtils.normalizeText(buttonText);

        return (
          actualText === expectedText ||
          actualText.startsWith(`${expectedText} `)
        );
      })
      .first();
  }

  /**
   * Gets the action-menu container in a table row without asserting its state.
   */
  static getMenuContainerInRow(
    row: TableRow,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return this.getRowActionCell(row).find(this.menuContainerSelector).first();
  }

  private static matchesMenuItemText(
    element: HTMLElement,
    menuItemText: string,
  ): boolean {
    const item = Cypress.$(element);
    const actualText = StringUtils.normalizeText(item.text());
    const expectedText = StringUtils.normalizeText(menuItemText);

    if (
      actualText === expectedText ||
      actualText.startsWith(`${expectedText} `)
    ) {
      return true;
    }

    // Visually hidden context can be adjacent to the menu item's visible label.
    const visibleItem = item.clone();
    visibleItem.find('.govuk-visually-hidden').remove();
    return StringUtils.normalizeText(visibleItem.text()) === expectedText;
  }

  /**
   * Gets a menu action, regardless of whether it is implemented as a link or button.
   */
  static getMenuItemInRow(
    row: JQuery<HTMLElement>,
    menuItemText: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy
      .wrap(row)
      .find('td')
      .last()
      .find(this.menuContainerSelector)
      .should('be.visible')
      .find('a, button')
      .filter((_, el) => this.matchesMenuItemText(el, menuItemText))
      .first();
  }

  /**
   * Gets a menu button in a table row by its text
   * @param row The table row element
   * @param menuButtonText The text of the menu button to find
   */
  static getMenuButtonInRow(
    row: JQuery<HTMLElement>,
    menuButtonText: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy
      .wrap(row)
      .find('td')
      .last()
      .find(this.menuContainerSelector)
      .should('be.visible')
      .find('button')
      .filter((_, el) => {
        const actualText = StringUtils.normalizeText(Cypress.$(el).text());
        const expectedText = StringUtils.normalizeText(menuButtonText);

        return (
          actualText === expectedText ||
          actualText.startsWith(`${expectedText} `)
        );
      })
      .first();
  }

  /**
   * Gets a menu link in a table row by its text
   * @param row The table row element
   * @param menuLinkText The text of the menu link to find
   */
  static getMenuLinkInRow(
    row: TableRow,
    menuLinkText: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return this.getRowActionCell(row)
      .find(this.menuContainerSelector)
      .filter(':visible')
      .find('a')
      .filter((_, el) => this.matchesMenuItemText(el, menuLinkText))
      .first();
  }

  /**
   * Gets a menu button in a table row by its text.
   */
  static getMenuActionButtonInRow(
    row: JQuery<HTMLElement>,
    menuButtonText: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy
      .wrap(row)
      .find('td')
      .last()
      .find(this.menuContainerSelector)
      .should('be.visible')
      .find('button')
      .filter((_, el) => {
        const actualText = StringUtils.normalizeText(Cypress.$(el).text());
        const expectedText = StringUtils.normalizeText(menuButtonText);

        return (
          actualText === expectedText ||
          actualText.startsWith(`${expectedText} `)
        );
      })
      .first();
  }

  /**
   * Gets the next pagination button if it exists
   * @param $body The body element to search within
   * @returns JQuery element of the next button, or empty if not found
   */
  static getNextPaginationButton(
    $body: JQuery<HTMLElement>,
  ): JQuery<HTMLElement> {
    const $pagination = this.getPaginationContainer($body);
    let $nextButton = $pagination.find('a[rel="next"]');
    if ($nextButton.length === 0) {
      $nextButton = $pagination.find('a:contains("Next")');
    }
    if ($nextButton.length === 0) {
      $nextButton = $pagination.find('button:contains("Next")');
    }
    return $nextButton;
  }

  /**
   * Gets the enabled next pagination button (filters out disabled buttons)
   * @param $body The body element to search within
   * @returns JQuery element of the enabled next button
   */
  static getEnabledNextPaginationButton(
    $body: JQuery<HTMLElement>,
  ): JQuery<HTMLElement> {
    const $nextButton = this.getNextPaginationButton($body);
    return $nextButton.filter((_, el) => {
      const $el = Cypress.$(el);
      return (
        !$el.hasClass('disabled') &&
        !$el.attr('disabled') &&
        !$el.parent().hasClass('disabled')
      );
    });
  }

  static getCheckboxInRow(
    row: JQuery<HTMLElement>,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy.wrap(row).find('td').first().find(this.checkboxSelector);
  }

  /**
   * Gets the "Select all" checkbox in the table header
   * @param tableCaption Optional caption of the table. If not provided, uses first table.
   */
  static getSelectAllCheckbox(
    tableCaption?: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return this.findTable(tableCaption)
      .find('thead')
      .find(this.checkboxSelector)
      .first();
  }

  /**
   * Gets the Actions toggle from the toolbar belonging to the named table
   * @param tableCaption Caption of the table
   * @param toggleButtonText Text of the toggle button (e.g. "Actions")
   */
  static getCaptionMenuToggle(
    tableCaption: string,
    toggleButtonText: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy
      .contains('caption', tableCaption, { matchCase: false })
      .closest('app-sortable-table')
      .find('[tableActions], caption .table-caption__actions')
      .find(this.mojMenuToggleSelector)
      .filter((_, el) =>
        StringUtils.normalizeText(Cypress.$(el).text()).includes(
          StringUtils.normalizeText(toggleButtonText),
        ),
      )
      .first();
  }

  /**
   * Gets a menu item from the open toolbar belonging to the named table
   * @param tableCaption Caption of the table
   * @param menuItemText Text of the menu item to find (e.g. "Result selected")
   */
  static getCaptionMenuItem(
    tableCaption: string,
    menuItemText: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy
      .contains('caption', tableCaption, { matchCase: false })
      .closest('app-sortable-table')
      .find('[tableActions], caption .table-caption__actions')
      .find(this.captionMenuItemSelector)
      .filter(
        (_, el) =>
          StringUtils.normalizeText(Cypress.$(el).text()) ===
          StringUtils.normalizeText(menuItemText),
      )
      .first();
  }

  /**
   * Gets the first page link (Page 1) from pagination
   * @param $body The body element to search within
   * @returns JQuery element of the first page link
   */
  static getFirstPageLink($body: JQuery<HTMLElement>): JQuery<HTMLElement> {
    return $body.find('a[aria-label="Page 1"]');
  }

  /**
   * Gets the pagination container
   * @param $body The body element to search within
   * @returns JQuery element of the pagination container
   */

  /**
   * Get last page link from pagination
   * @param $body The body element to search within
   * @returns JQuery element of the last page link
   */
  static getLastPageLink($body: JQuery<HTMLElement>): JQuery<HTMLElement> {
    return $body.find('a[aria-label="Last page"]');
  }

  static getPaginationContainer(
    $body: JQuery<HTMLElement>,
  ): JQuery<HTMLElement> {
    // Try multiple selectors to be framework-agnostic
    let $pagination = $body.find(this.paginationNavSelector);
    if ($pagination.length === 0) {
      $pagination = $body.find(this.paginationClassSelector);
    }
    return $pagination;
  }

  /**
   * Gets all page links from pagination
   * @param $body The body element to search within
   * @returns JQuery element of all page links
   */
  static getPageLinks($body: JQuery<HTMLElement>): JQuery<HTMLElement> {
    const $pagination = this.getPaginationContainer($body);
    if ($pagination.length === 0) {
      return Cypress.$();
    }
    return $pagination.find(this.pageLinkSelector);
  }

  /**
   * Gets the current page number from pagination
   * @param $body The body element to search within
   * @returns The current page number, or 1 if not found
   */
  static getCurrentPageNumber($body: JQuery<HTMLElement>): number {
    const $currentPage = $body.find(this.activePageLinkSelector);
    if ($currentPage.length > 0) {
      const ariaLabel = $currentPage.attr('aria-label') || '';
      const match = ariaLabel.match(/Page (\d+)/);
      if (match) {
        return parseInt(match[1], 10);
      }
    }
    return 1;
  }

  /**
   * Gets the currently active pagination link (aria-current="page")
   * @returns Cypress chainable of the active page anchor
   */
  static getActivePageLink(): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy.get(this.activePageLinkSelector);
  }

  /**
   * Gets the pagination link for a specific page number
   * @param pageNumber The 1-based page number
   * @returns Cypress chainable of the page anchor
   */
  static getPageLinkByNumber(
    pageNumber: number,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy.get(`a[aria-label="Page ${pageNumber}"]`);
  }

  /**
   * Gets the last page link from pagination
   * @param $body The body element to search within
   * @returns JQuery element of the last page link
   */
  static verifyButtonInTableRows(
    tableCaption: string,
    buttonText: string,
  ): Cypress.Chainable<void> {
    return this.findTable(tableCaption)
      .find(this.tableBodyRowSelector)
      .find('td')
      .last()
      .find('button')
      .should('contain', buttonText)
      .click() as unknown as Cypress.Chainable<void>;
  }

  /**
   * Verifies that a checkbox in a table row exists and checks it.
   * The table row is searched by the given column values.
   * @param columnValues The column values to search for
   * @returns JQuery element of the checkbox
   */
  static verifyCheckboxInTableRows(
    columnValues: Record<string, string>,
  ): Cypress.Chainable<boolean> {
    return TableSearch.searchWithPagination(
      columnValues,
      undefined,
      true,
      (row: JQuery<HTMLElement>): Cypress.Chainable<void> => {
        // Ensure the callback returns a Chainable<void> to satisfy typing
        return TableElement.getCheckboxInRow(row).then((checkbox) => {
          cy.wrap(checkbox)
            .scrollIntoView()
            .should('exist')
            .and('not.be.disabled')
            .check({ force: true });
        }) as unknown as Cypress.Chainable<void>;
      },
    );
  }

  static findLinkInRowOfTable(
    linkText: string,
    tableName?: string,
    rowData: Record<string, string> = {},
  ): Cypress.Chainable {
    return TableElement.findTable(tableName)
      .contains('tr', Object.values(rowData)[0] ?? '')
      .find(this.rowLinkSelector)
      .contains(linkText);
  }

  static findButtonInRowOfTable(
    text: string,
    tableName?: string,
    rowData: Record<string, string> = {},
  ): Cypress.Chainable {
    return TableElement.findTable(tableName)
      .contains('tr', Object.values(rowData)[0] ?? '')
      .find('a, button')
      .contains(text);
  }

  static getLinkInRow(
    row: JQuery<HTMLElement>,
    linkText: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy
      .wrap(row)
      .find(this.rowLinkSelector)
      .filter((_, el) =>
        StringUtils.normalizeText(Cypress.$(el).text()).includes(
          StringUtils.normalizeText(linkText),
        ),
      )
      .first();
  }

  static verifyLinkInTableRows(
    columnValues: Record<string, string>,
    linkText: string,
  ): Cypress.Chainable<boolean> {
    return TableSearch.searchWithPagination(
      columnValues,
      undefined,
      true,
      (row: JQuery<HTMLElement>): Cypress.Chainable<void> => {
        return TableElement.getLinkInRow(row, linkText).should(
          'exist',
        ) as unknown as Cypress.Chainable<void>;
      },
    );
  }

  static verifyLinkIsNotVisibleInTableRows(
    columnValues: Record<string, string>,
    linkText: string,
  ): void {
    TableSearch.searchWithPagination(
      columnValues,
      undefined,
      true,
      (row: JQuery<HTMLElement>): Cypress.Chainable<void> => {
        return TableElement.getLinkInRow(row, linkText).should(
          'not.exist',
        ) as unknown as Cypress.Chainable<void>;
      },
    );
  }

  static getRowByIndex(
    tableCaption: string,
    rowIndex: number,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return this.findTable(tableCaption)
      .find(this.tableBodyRowSelector)
      .eq(rowIndex);
  }
}
