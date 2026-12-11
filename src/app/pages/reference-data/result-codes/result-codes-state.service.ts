import { Injectable } from '@angular/core';

import { ReferenceDataSearchState } from '../shared/reference-data-search-state';

import { GetResultCodesRequestParams } from '@openapi';

export type ResultCodeFilters = Pick<
  GetResultCodesRequestParams,
  'code' | 'title' | 'date'
>;

export type ResultCodeFormValue = {
  code: string;
  title: string;
  date: string | null;
};
export type ResultCodeRow = { code: string; title: string };

@Injectable({ providedIn: 'root' })
export class ResultCodesStateService extends ReferenceDataSearchState<
  ResultCodeFilters,
  ResultCodeFormValue,
  ResultCodeRow
> {}
