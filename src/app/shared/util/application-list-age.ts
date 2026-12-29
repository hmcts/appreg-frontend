import { ApplicationListStatus } from '@openapi';

// ARCPOC-2027: provisional prototype bands for business review, independent of auto-close policy.
export const APPLICATION_LIST_AGE_BANDS = {
  amberFrom: 15,
  redFrom: 30,
} as const;

export interface ApplicationListAge {
  label: string;
  description: string;
  colour: 'green' | 'amber' | 'red' | null;
}

const londonDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function applicationListAge(
  date: string | undefined,
  status: ApplicationListStatus | undefined,
  now = new Date(),
): ApplicationListAge | null {
  if (
    status !== ApplicationListStatus.OPEN ||
    !date ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return null;
  }
  const scheduled = Date.parse(`${date}T00:00:00Z`);
  if (
    !Number.isFinite(scheduled) ||
    new Date(scheduled).toISOString().slice(0, 10) !== date
  ) {
    return null;
  }
  const today = londonCalendarDate(now);
  const days = Math.round((today - scheduled) / 86_400_000);
  if (days < 0) {
    return { label: 'Scheduled', description: 'Scheduled', colour: null };
  }
  return {
    label: days === 0 ? 'Today' : `${days} ${days === 1 ? 'day' : 'days'} ago`,
    description: `${days} ${days === 1 ? 'day' : 'days'} since list date`,
    colour:
      days >= APPLICATION_LIST_AGE_BANDS.redFrom
        ? 'red'
        : days >= APPLICATION_LIST_AGE_BANDS.amberFrom
          ? 'amber'
          : 'green',
  };
}

/** London calendar date represented as UTC midnight for date-only arithmetic. */
export function londonCalendarDate(now = new Date()): number {
  const parts = londonDate.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((value) => value.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day'));
}
