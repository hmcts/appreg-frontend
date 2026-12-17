/// <reference types="cypress" />

import { TextElement } from '../../../pageobjects/generic/text/TextElement';
import { StringUtils } from '../../../utils/StringUtils';

export class TextHelper {
  /**
   * Asserts that a text element contains the expected text.
   * @param selector CSS selector for the text element
   * @param expectedText The expected text content
   */
  static verifyTextPresence(selector: string, expectedText: string): void {
    TextElement.getText(selector).should('contain.text', expectedText);
  }

  static verifyTextPresenceMatchingAny(
    selector: string,
    expectedTexts: string[],
  ): void {
    TextElement.getText(selector).should(($element) => {
      const actualText = $element.text();
      expect(
        expectedTexts.some((expectedText) => actualText.includes(expectedText)),
        `Text includes one of: ${expectedTexts.join(' or ')}`,
      ).to.equal(true);
    });
  }

  /**
   * Verifies that the page title contains the expected text
   */
  static verifyPageTitle(titleSelector: string, expectedText: string): void {
    TextElement.getText(titleSelector)
      .first()
      .should('include.text', expectedText);
  }

  static verifyPageHeading(
    headingSelector: string,
    expectedText: string,
  ): void {
    TextElement.getText(headingSelector)
      .first()
      .should('contain.text', expectedText);
  }

  /**
   * Verifies text exists within a labeled section
   * @param sectionLabel The label/heading of the section
   * @param expectedText The expected text content within that section
   */
  static verifyTextInSection(sectionLabel: string, expectedText: string): void {
    const exactLabel = new RegExp(
      String.raw`^\s*${Cypress._.escapeRegExp(sectionLabel)}\s*$`,
    );

    TextElement.getTextByContent(exactLabel, 'label, legend, p.govuk-body')
      .closest('fieldset, .govuk-form-group, .govuk-grid-row')
      .should(($section) => {
        const normalizedText = StringUtils.normalizeText($section.text());
        expect(normalizedText).to.include(expectedText);
      });
  }

  /**
   * Verifies that a field-level error message is displayed under a specific field
   * @param fieldLabel The label of the field (e.g., "Date", "Time")
   * @param errorMessage The expected error message text
   */
  static verifyFieldError(fieldLabel: string, errorMessage: string): void {
    TextElement.getTextByContent(fieldLabel, 'label, legend')
      .closest('fieldset, .govuk-form-group')
      .find('.govuk-error-message')
      .should('be.visible')
      .and(($errorMessage) => {
        const errorText = $errorMessage.text().trim();
        const normalizedError = StringUtils.normalizeText(errorText);
        const cleanedText = normalizedError
          .replace(/^(Error:|Error\s*)/i, '')
          .trim();

        expect(cleanedText, `Field error for "${fieldLabel}"`).to.include(
          errorMessage,
        );
      });
  }
}
