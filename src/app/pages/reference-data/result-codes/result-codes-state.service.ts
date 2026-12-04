import { Injectable } from '@angular/core';

import { ErrorItem } from '@components/error-summary/error-summary.component';
import { GetResultCodesRequestParams } from '@openapi';

export type ResultCodeFilters = Pick<
  GetResultCodesRequestParams,
  'code' | 'title'
>;
export type ResultCodeSort = { key: string; direction: 'asc' | 'desc' };

export interface ResultCodesSnapshot {
  form: { code: string; title: string };
  appliedFilters: ResultCodeFilters;
  rows: { code: string; title: string }[];
  errors: ErrorItem[];
  fieldErrors: readonly ErrorItem[];
  hasSearched: boolean;
  submitted: boolean;
  currentPage: number;
  totalPages: number;
  sort: ResultCodeSort;
  pending: boolean;
}

// In-memory state survives tab navigation without persisting reference data to storage.
@Injectable({ providedIn: 'root' })
export class ResultCodesStateService {
  snapshot: ResultCodesSnapshot | null = null;
}
