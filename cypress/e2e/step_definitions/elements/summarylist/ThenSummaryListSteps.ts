import { DataTable, Then } from '@badeball/cypress-cucumber-preprocessor';

import { SummaryListHelper } from '../../../../support/helper/forms/summarylist/SummaryListHelper';
import { DateTimeUtil } from '../../../../support/utils/DateTimeUtil';
import { TestDataGenerator } from '../../../../support/utils/TestDataGenerator';

function verifySummaryListRow(
  key: string,
  value: string,
  heading?: string,
): string {
  const resolvedDateValue = DateTimeUtil.parseDateValue(value);
  const resolvedValue =
    TestDataGenerator.replaceRandomPlaceholders(resolvedDateValue);
  const resolvedTimeValue = /\btimenowhhmm\b/i.test(value)
    ? resolvedValue
    : undefined;

  SummaryListHelper.verifySummaryListRow(
    key,
    resolvedValue,
    resolvedTimeValue,
    heading,
  );
  return resolvedValue;
}

Then(
  'User Should See Summary List Row With Key {string} And Value {string}',
  (key: string, value: string) => {
    const resolvedValue = verifySummaryListRow(key, value);
    cy.screenshot(`VerifiedSummaryListRow-${key}-${resolvedValue}`);
  },
);

Then(
  'User Should See Summary List Under Heading {string} With Values:',
  (heading: string, dataTable: DataTable) => {
    const rows = dataTable.hashes();
    if (
      rows.length === 0 ||
      rows.some(({ Key, Value }) => !Key || Value === undefined)
    ) {
      throw new Error('DataTable must contain rows with Key and Value columns');
    }

    for (const { Key: key, Value: value } of rows) {
      verifySummaryListRow(key, value, heading);
    }
  },
);
