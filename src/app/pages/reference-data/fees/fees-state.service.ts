import { Injectable } from '@angular/core';

import { ReferenceDataSearchState } from '../shared/reference-data-search-state';

import { GetFeesRequestParams } from '@openapi';

export type FeeFilters = Pick<
  GetFeesRequestParams,
  'reference' | 'description' | 'date'
>;

export type FeeFormValue = {
  reference: string;
  description: string;
  date: string | null;
};
export type FeeRow = {
  reference: string;
  description: string;
  amount: string;
  startDate: string;
  endDate: string;
};

@Injectable({ providedIn: 'root' })
export class FeesStateService extends ReferenceDataSearchState<
  FeeFilters,
  FeeFormValue,
  FeeRow
> {}
