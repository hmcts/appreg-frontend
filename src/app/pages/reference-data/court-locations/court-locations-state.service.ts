import { Injectable } from '@angular/core';

import { ReferenceDataSearchState } from '../shared/reference-data-search-state';

import { GetCourtLocationsRequestParams } from '@openapi';

export type CourtLocationFilters = Pick<
  GetCourtLocationsRequestParams,
  'code' | 'name' | 'date'
>;

export type CourtLocationFormValue = {
  code: string;
  name: string;
  date: string | null;
};
export type CourtLocationRow = { code: string; name: string };

@Injectable({ providedIn: 'root' })
export class CourtLocationsStateService extends ReferenceDataSearchState<
  CourtLocationFilters,
  CourtLocationFormValue,
  CourtLocationRow
> {}
