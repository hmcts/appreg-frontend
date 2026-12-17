import { Then } from '@badeball/cypress-cucumber-preprocessor';

import { NavigationHelper } from '../../../../support/helper/navigation/NavigationHelper';

Then('User Verify The Page Title Is {string}', (expectedTitle: string) => {
  NavigationHelper.verifyPageTitle(expectedTitle);
});

Then('User Verify The Page URL Is {string}', (expectedUrl: string) => {
  NavigationHelper.verifyPageUrl(expectedUrl);
});

Then('User Verify The Page URL Contains {string}', (partialUrl: string) => {
  NavigationHelper.verifyPageUrlContains(partialUrl);
});

Then('User Verify The Page Path Matches {string}', (pattern: string) => {
  NavigationHelper.verifyPagePathMatches(pattern);
});

Then('User Takes Screenshot {string}', (screenshotName: string) => {
  cy.screenshot(screenshotName, { overwrite: true });
});
