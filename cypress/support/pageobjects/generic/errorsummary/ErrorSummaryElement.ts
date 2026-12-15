/// <reference types="cypress" />

export class ErrorSummaryElement {
  static getErrorSummary() {
    return cy.get('.govuk-error-summary');
  }
}
