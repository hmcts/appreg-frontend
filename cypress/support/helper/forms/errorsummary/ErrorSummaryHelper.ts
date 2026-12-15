import { ErrorSummaryElement } from '../../../pageobjects/generic/errorsummary/ErrorSummaryElement';
import { StringUtils } from '../../../utils/StringUtils';

export class ErrorSummaryHelper {
  static verifyErrorSummaryIsVisible(messageText: string): void {
    const expectedText = StringUtils.normalizeText(messageText);

    ErrorSummaryElement.getErrorSummary()
      .should('be.visible')
      .and(($summary) => {
        expect(StringUtils.normalizeText($summary.text())).to.contain(
          expectedText,
        );
      });
  }
}
