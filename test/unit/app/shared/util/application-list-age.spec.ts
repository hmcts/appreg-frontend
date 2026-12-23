import { ApplicationListStatus } from '@openapi';
import { applicationListAge } from '@util/application-list-age';

const open = ApplicationListStatus.OPEN;

describe('applicationListAge', () => {
  const now = new Date('2026-12-21T12:00:00Z');

  it.each([
    ['2026-12-21', 'Today', 'green'],
    ['2026-12-20', '1 day ago', 'green'],
    ['2026-12-07', '14 days ago', 'green'],
    ['2026-12-06', '15 days ago', 'amber'],
    ['2026-11-22', '29 days ago', 'amber'],
    ['2026-11-21', '30 days ago', 'red'],
    ['2026-10-01', '81 days ago', 'red'],
    ['2026-12-22', 'Scheduled', null],
  ])('classifies %s as %s', (date, label, colour) => {
    expect(applicationListAge(date, open, now)).toMatchObject({
      label,
      colour,
    });
  });

  it.each([undefined, '', 'invalid', '2026-02-30', '2026-13-01'])(
    'omits invalid date %s',
    (date) => {
      expect(applicationListAge(date, open, now)).toBeNull();
    },
  );

  it('omits closed lists', () => {
    expect(
      applicationListAge('2026-11-01', ApplicationListStatus.CLOSED, now),
    ).toBeNull();
  });

  it('uses the London day when UTC is still the previous day', () => {
    expect(
      applicationListAge('2026-06-01', open, new Date('2026-06-01T23:30:00Z'))
        ?.description,
    ).toBe('1 day since list date');
  });

  it.each([
    ['2026-03-29', '2026-03-29T23:30:00Z'],
    ['2026-10-25', '2026-10-26T00:30:00Z'],
  ])('counts calendar days across the clock change on %s', (date, current) => {
    expect(applicationListAge(date, open, new Date(current))?.label).toBe(
      '1 day ago',
    );
  });
});
