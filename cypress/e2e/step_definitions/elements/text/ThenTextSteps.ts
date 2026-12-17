import { Then } from '@badeball/cypress-cucumber-preprocessor';

import { TextHelper } from '../../../../support/helper/forms/text/TextHelper';
import { TextboxHelper } from '../../../../support/helper/forms/textbox/TextboxHelper';
import { PageElements } from '../../../../support/pageobjects/pageelements/PageElements';
import { TestDataGenerator } from '../../../../support/utils/TestDataGenerator';

Then('User See {string} On The Page', (expectedText: string) => {
  const resolvedText = TestDataGenerator.parseValue(expectedText);
  const currentMinute = /\btimenowhhmm\b(?![+-]\d)/i;

  if (!currentMinute.test(expectedText)) {
    TextHelper.verifyTextPresence(PageElements.body, resolvedText);
    return;
  }

  const previousMinuteText = TestDataGenerator.parseValue(
    expectedText.replace(currentMinute, 'timenowhhmm-1m'),
  );
  TextHelper.verifyTextPresenceMatchingAny(PageElements.body, [
    resolvedText,
    previousMinuteText,
  ]);
});

Then('User Sees Title of Page Contains {string}', (expectedText: string) => {
  TextHelper.verifyPageTitle(PageElements.title, expectedText);
});

Then('User Sees Page Heading {string}', (expectedText: string) => {
  TextHelper.verifyPageHeading(PageElements.pageHeading, expectedText);
});

Then(
  'User Sees Text {string} In {string} Field',
  (expectedText: string, containerLabel: string) => {
    TextHelper.verifyTextInSection(containerLabel, expectedText);
  },
);

Then(
  'User Sees Field Error {string} For {string}',
  (errorMessage: string, fieldLabel: string) => {
    TextHelper.verifyFieldError(fieldLabel, errorMessage);
    cy.screenshot(`FieldError-${fieldLabel}`);
  },
);

Then('User Highlights The Text In Text Input {string}', (field: string) => {
  TextboxHelper.highlightTextInput(field);
  cy.screenshot(`HighlightedTextInput-${field}`);
});

Then(
  'User Highlights And Replaces The Text In Text Input {string} With {string}',
  (field: string, newText: string) => {
    TextboxHelper.highlightAndReplaceText(field, newText);
    cy.screenshot(`HighlightedAndReplacedTextInput-${field}`);
  },
);
