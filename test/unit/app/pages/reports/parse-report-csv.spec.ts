import { parseReportCsv } from '@components/reports/report-preview/parse-report-csv';

describe('parseReportCsv', () => {
  it('uses the second row as headings when the CSV starts with a report title', () => {
    const csv =
      'Fees Report\r\n' +
      'List Date,Court,Notes\r\n' +
      '04/12/2026,"Court, A","First line\r\nSecond ""line"""\r\n';

    expect(parseReportCsv(csv)).toEqual({
      columns: ['List Date', 'Court', 'Notes'],
      rows: [['04/12/2026', 'Court, A', 'First line\r\nSecond "line"']],
    });
  });

  it('also accepts CSV without a title row and removes a BOM', () => {
    expect(parseReportCsv('\uFEFFCode,Count\r\nX1,2\r\n')).toEqual({
      columns: ['Code', 'Count'],
      rows: [['X1', '2']],
    });
  });

  it('rejects an unclosed quoted field', () => {
    expect(() => parseReportCsv('Code,Notes\nX1,"unfinished')).toThrow(
      'CSV contains an unclosed quoted field',
    );
  });
});
