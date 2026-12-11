import { Injectable } from '@angular/core';

import type {
  ReferenceCodeFilters,
  ReferenceCodeFormValue,
} from '../shared/reference-code-search.base';
import { ReferenceDataSearchState } from '../shared/reference-data-search-state';

export type ApplicationCodeRow = {
  code: string;
  title: string;
  isFeeDue: 'Yes' | 'No';
  applicationCodeId?: number;
  date?: string;
};

@Injectable({ providedIn: 'root' })
export class ApplicationCodesStateService extends ReferenceDataSearchState<
  ReferenceCodeFilters,
  ReferenceCodeFormValue,
  ApplicationCodeRow
> {}
