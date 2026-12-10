import { ReportOption } from '@components/report-option/report-selector.component';

export const reportOptions: ReportOption[] = (
  [
    [
      'combined-application-list',
      'Combined application list',
      'Open and closed lists with application and fee details.',
    ],
    [
      'activity-audit',
      'Activity audit',
      'Provides a report of all user activity for a given period and optionally filtered by username.',
    ],
    [
      'fees',
      'Fees',
      'Report of dealt-with applications with fee details for a date range and optional filters.',
    ],
    [
      'list-maintenance',
      'List maintenance',
      "Provides a report of all 'open' lists that are older than a specified date.",
    ],
    [
      'search-warrants',
      'Search warrants',
      'Provides an index of all search warrants by date and location filters.',
    ],
    [
      'workload',
      'Workload',
      'Closed lists by date and location within a specified period.',
    ],
    [
      'duration',
      'Duration',
      'Closed lists with recorded duration for a date range and location filters.',
    ],
    [
      'private-prosecutors-index',
      'Private prosecutors index',
      'Index of applications for MX99010 (private prosecutors).',
    ],
  ] as const
).map(([id, label, hint]) => ({ id, label, hint }));
