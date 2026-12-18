/// <reference types="cypress" />

export class SummaryListElement {
  private static readonly summaryListSelector = '.govuk-summary-list';
  private static readonly summaryListRowSelector = '.govuk-summary-list__row';

  static findSummaryList(
    heading?: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    if (heading === undefined) {
      return cy.get(this.summaryListSelector);
    }

    const headingText = new RegExp(
      String.raw`^\s*${Cypress._.escapeRegExp(heading)}\s*$`,
    );
    return cy
      .contains('h1, h2, h3, h4, h5, h6', headingText)
      .next(this.summaryListSelector);
  }

  static findSummaryListRows(
    heading?: string,
  ): Cypress.Chainable<JQuery<HTMLElement>> {
    return this.findSummaryList(heading).find(this.summaryListRowSelector);
  }
}
