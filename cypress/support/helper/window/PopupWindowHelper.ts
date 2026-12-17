/// <reference types="cypress" />

import { ComparisonUtils } from '../../utils/ComparisonUtils';
import { StringUtils } from '../../utils/StringUtils';
import { TestDataGenerator } from '../../utils/TestDataGenerator';
import { ApiBaseHelper } from '../api/apiBase/ApiBaseHelper';

export class PopupWindowHelper {
  private static popupUrl: string | undefined;
  private static readonly popupStorage = new Map<string, string>();
  private static readonly openStubs = new WeakMap<
    Window,
    ReturnType<typeof cy.stub>
  >();

  static captureNextPopup(): void {
    cy.window().then((window) => {
      PopupWindowHelper.popupUrl = undefined;
      PopupWindowHelper.popupStorage.clear();

      const popup = {
        focus: cy.stub().as('popupWindowFocus'),
        closed: false,
        close() {
          this.closed = true;
        },
        location: {
          replace(url: string) {
            PopupWindowHelper.popupUrl = url;
          },
        },
        sessionStorage: {
          setItem(key: string, value: string) {
            PopupWindowHelper.popupStorage.set(key, value);
          },
        },
      };

      let openStub = PopupWindowHelper.openStubs.get(window);
      if (openStub && window.open === openStub) {
        openStub.resetHistory();
      } else {
        openStub = cy.stub(window, 'open');
        PopupWindowHelper.openStubs.set(window, openStub);
      }

      openStub.as('popupWindowOpen').callsFake((url: string) => {
        PopupWindowHelper.popupUrl = url;
        return popup;
      });
    });
  }

  static verifyUrlContains(expectedUrlFragment: string): void {
    ApiBaseHelper.resolveEndpointPlaceholders(expectedUrlFragment).then(
      (resolvedFragment) => {
        cy.get('@popupWindowOpen').should(() => {
          expect(PopupWindowHelper.popupUrl).to.include(resolvedFragment);
        });
      },
    );
  }

  static verifyWindowName(expectedName: string): void {
    cy.get('@popupWindowOpen').should(
      'have.been.calledWithMatch',
      Cypress.sinon.match.string,
      expectedName,
    );
  }

  static visitCapturedPopup(): void {
    cy.get('@popupWindowOpen')
      .should(() => {
        expect(PopupWindowHelper.popupUrl, 'captured popup URL')
          .to.be.a('string')
          .and.have.length.greaterThan(0);
      })
      .then(() => {
        return cy.visit(PopupWindowHelper.popupUrl as string, {
          onBeforeLoad(window) {
            for (const [key, value] of PopupWindowHelper.popupStorage) {
              window.sessionStorage.setItem(key, value);
            }
          },
        });
      });
  }

  static verifyApplicationCount(count: number): void {
    cy.get('.app-print-preview')
      .find('.app-print-preview-entry')
      .should('have.length', count);
  }

  static verifyTitle(expectedTitle: string): void {
    cy.title().should('eq', TestDataGenerator.parseValue(expectedTitle));
  }

  static verifyHeading(expectedHeading: string): void {
    cy.get('.app-print-preview h1').should(
      'have.text',
      TestDataGenerator.parseValue(expectedHeading),
    );
  }

  static verifySummaryValues(
    rows: readonly { Label: string; Value: string }[],
  ): void {
    const occurrences = new Map<string, number>();

    for (const { Label: label, Value: value } of rows) {
      const resolvedLabel = TestDataGenerator.parseValue(label);
      const resolvedValue = TestDataGenerator.parseValue(value);
      const hasDynamicMinute = /\btimenowhhmm\b/i.test(value);
      const occurrence = occurrences.get(resolvedLabel) ?? 0;
      occurrences.set(resolvedLabel, occurrence + 1);

      cy.get('.govuk-summary-list__row')
        .filter((_, row) => {
          const actualLabel = StringUtils.normalizeText(
            Cypress.$(row).find('.govuk-summary-list__key').text(),
          );
          return actualLabel === StringUtils.normalizeText(resolvedLabel);
        })
        .eq(occurrence)
        .find('.govuk-summary-list__value')
        .should((valueElement) => {
          const actualValue =
            valueElement.prop('innerText') ?? valueElement.text();
          const normalizedActual = StringUtils.normalizeText(actualValue);
          const normalizedExpected = StringUtils.normalizeText(resolvedValue);

          if (normalizedActual.includes(normalizedExpected)) {
            return;
          }

          const expectedTimes = resolvedValue.match(/\d{1,2}:\d{2}/g) ?? [];
          const expectedWithoutTimes = normalizedExpected.replace(
            /\d{1,2}:\d{2}/g,
            '',
          );

          if (
            hasDynamicMinute &&
            normalizedActual
              .replace(/\d{1,2}:\d{2}/g, '')
              .includes(expectedWithoutTimes) &&
            expectedTimes.every((time) =>
              ComparisonUtils.textContainsTimeWithTolerance(
                actualValue,
                time,
                2,
              ),
            )
          ) {
            return;
          }

          expect(normalizedActual).to.contain(normalizedExpected);
        });
    }
  }

  static closeCapturedPopup(): void {
    cy.get('@popupWindowFocus').should('have.been.called');
  }
}
