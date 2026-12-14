import { Directive } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Observable, map } from 'rxjs';

import {
  buildReferenceDateSearchErrors,
  createReferenceDateControl,
  ukToday,
} from './reference-data-date-filter';
import { ReferenceDataSearchState } from './reference-data-search-state';
import { ReferenceDataSearchBase } from './reference-data-search.base';

import { Row } from '@core-types/table/row.types';

export interface ReferenceCodeFilters {
  code?: string;
  title?: string;
  date?: string;
}

export interface ReferenceCodeFormValue {
  code: string;
  title: string;
  date: string | null;
}

interface ReferenceCodeRequest extends ReferenceCodeFilters {
  pageNumber: number;
  pageSize: number;
  sort: string[];
}

interface ReferenceCodeSearchDefinition<TItem, TRow> {
  store: ReferenceDataSearchState<
    ReferenceCodeFilters,
    ReferenceCodeFormValue,
    TRow
  >;
  loadPage: (request: ReferenceCodeRequest) => Observable<{
    content: TItem[];
    totalElements: number;
    totalPages?: number;
  }>;
  sortKey: (key: string) => string;
  toRow: (item: TItem, date: string | undefined) => TRow;
}

const CODE_MAX_LENGTH = 10;
const TITLE_MAX_LENGTH = 500;

@Directive()
export abstract class ReferenceCodeSearchBase<
  TRow extends Row,
> extends ReferenceDataSearchBase<
  ReferenceCodeFilters,
  ReferenceCodeFormValue,
  TRow
> {
  override readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(CODE_MAX_LENGTH)],
    }),
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(TITLE_MAX_LENGTH)],
    }),
    date: createReferenceDateControl(),
  });

  protected initialiseCodeSearch<TItem>({
    store,
    loadPage,
    sortKey,
    toRow,
  }: ReferenceCodeSearchDefinition<TItem, TRow>): void {
    this.initialise({
      store,
      readForm: () => this.form.getRawValue(),
      writeForm: (value) => {
        const date = value.date ?? ukToday();
        this.form.setValue({ ...value, date });

        return date === value.date ? undefined : ['date'];
      },
      resetForm: () =>
        this.form.reset({ code: '', title: '', date: ukToday() }),
      filters: () => {
        const { code, title, date } = this.form.getRawValue();

        return {
          code: code.trim() || undefined,
          title: title.trim() || undefined,
          date: date ?? undefined,
        };
      },
      validate: () =>
        buildReferenceDateSearchErrors(this.form, {
          code: {
            maxlength: `Code must be ${CODE_MAX_LENGTH} characters or fewer`,
          },
          title: {
            maxlength: `Title must be ${TITLE_MAX_LENGTH} characters or fewer`,
          },
        }),
      load: ({ filters, pageNumber, pageSize, sort }) =>
        loadPage({
          ...filters,
          pageNumber,
          pageSize,
          sort: [`${sortKey(sort.key)},${sort.direction}`],
        }).pipe(
          map((page) => ({
            rows: page.content.map((item) => toRow(item, filters.date)),
            totalPages:
              page.totalPages ?? Math.ceil(page.totalElements / pageSize),
          })),
        ),
    });
  }
}
