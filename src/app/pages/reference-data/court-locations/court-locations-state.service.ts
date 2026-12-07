import { Injectable } from '@angular/core';

import { ErrorItem } from '@components/error-summary/error-summary.component';
import { GetCourtLocationsRequestParams } from '@openapi';

export type CourtLocationFilters = Pick<
  GetCourtLocationsRequestParams,
  'code' | 'name'
>;
export type CourtLocationSort = { key: string; direction: 'asc' | 'desc' };

export interface CourtLocationsSnapshot {
  form: { code: string; name: string };
  appliedFilters: CourtLocationFilters;
  rows: { code: string; name: string }[];
  errors: ErrorItem[];
  fieldErrors: readonly ErrorItem[];
  hasSearched: boolean;
  submitted: boolean;
  currentPage: number;
  totalPages: number;
  sort: CourtLocationSort;
  pending: boolean;
}

// In-memory state survives tab navigation without persisting reference data to storage.
@Injectable({ providedIn: 'root' })
export class CourtLocationsStateService {
  snapshot: CourtLocationsSnapshot | null = null;
}
