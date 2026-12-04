import { Injectable } from '@angular/core';

import { ErrorItem } from '@components/error-summary/error-summary.component';
import { GetApplicationCodesRequestParams } from '@openapi';

export type ApplicationCodeFilters = Pick<
  GetApplicationCodesRequestParams,
  'code' | 'title' | 'date'
>;
export type ApplicationCodeSort = { key: string; direction: 'asc' | 'desc' };

export interface ApplicationCodesSnapshot {
  form: { code: string; title: string; date: string | null };
  appliedFilters: ApplicationCodeFilters;
  rows: { code: string; title: string }[];
  errors: ErrorItem[];
  fieldErrors: readonly ErrorItem[];
  hasSearched: boolean;
  submitted: boolean;
  currentPage: number;
  totalPages: number;
  sort: ApplicationCodeSort;
  pending: boolean;
}

// In-memory state survives tab navigation without persisting reference data to storage.
@Injectable({ providedIn: 'root' })
export class ApplicationCodesStateService {
  snapshot: ApplicationCodesSnapshot | null = null;
}
