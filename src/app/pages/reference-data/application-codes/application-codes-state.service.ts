import { Injectable } from '@angular/core';

import { ReferenceDataSearchState } from '../shared/reference-data-search-state';

import { GetApplicationCodesRequestParams } from '@openapi';

export type ApplicationCodeFilters = Pick<
  GetApplicationCodesRequestParams,
  'code' | 'title' | 'date'
>;
export type ApplicationCodeFormValue = {
  code: string;
  title: string;
  date: string | null;
};
export type ApplicationCodeRow = {
  code: string;
  title: string;
  isFeeDue: 'Yes' | 'No';
  applicationCodeId?: number;
  date?: string;
};

@Injectable({ providedIn: 'root' })
export class ApplicationCodesStateService extends ReferenceDataSearchState<
  ApplicationCodeFilters,
  ApplicationCodeFormValue,
  ApplicationCodeRow
> {}
