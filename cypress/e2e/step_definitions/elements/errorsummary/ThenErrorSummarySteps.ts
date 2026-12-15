import { Then } from '@badeball/cypress-cucumber-preprocessor';

import { ErrorSummaryHelper } from '../../../../support/helper/forms/errorsummary/ErrorSummaryHelper.ts';

Then('User Sees Error Summary Message {string}', (message: string) => {
  ErrorSummaryHelper.verifyErrorSummaryIsVisible(message);
});
