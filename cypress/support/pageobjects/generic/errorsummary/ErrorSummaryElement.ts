/// <reference types="cypress" />

export class ErrorSummaryElement {
  static getErrorSummary(): Cypress.Chainable<JQuery<HTMLElement>> {
    return cy.get('.govuk-error-summary');
  }
}
