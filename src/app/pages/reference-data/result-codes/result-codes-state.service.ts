import { Injectable } from '@angular/core';

import type {
  ReferenceCodeFilters,
  ReferenceCodeFormValue,
} from '../shared/reference-code-search.base';
import { ReferenceDataSearchState } from '../shared/reference-data-search-state';

export type ResultCodeRow = {
  code: string;
  title: string;
  resultCodeId?: number;
};

@Injectable({ providedIn: 'root' })
export class ResultCodesStateService extends ReferenceDataSearchState<
  ReferenceCodeFilters,
  ReferenceCodeFormValue,
  ResultCodeRow
> {}
