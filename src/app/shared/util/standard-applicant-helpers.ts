/*
Helper functions for Standard Applicants
*/

import { formatDate as ngFormatDate } from '@angular/common';

import { Applicant } from '@openapi';

export function getStandardApplicantName(record: {
  name?: string | null;
  applicant?: Pick<Applicant, 'organisation'>;
}): string | undefined {
  return record.name ?? record.applicant?.organisation?.name ?? undefined;
}

export function formatDate(iso?: string | null): string {
  if (!iso) {
    return '—';
  }

  try {
    return ngFormatDate(iso, 'mediumDate', 'en-GB');
  } catch {
    return '—';
  }
}
