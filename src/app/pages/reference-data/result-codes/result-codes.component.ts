import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { map } from 'rxjs';

import {
  buildReferenceDateSearchErrors,
  createReferenceDateControl,
  ukToday,
} from '../shared/reference-data-date-filter';
import { ReferenceDataSearchBase } from '../shared/reference-data-search.base';
import { ReferenceDataSearchComponent } from '../shared/reference-data-search.component';

import {
  ResultCodeFilters,
  ResultCodeFormValue,
  ResultCodeRow,
  ResultCodesStateService,
} from './result-codes-state.service';

import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { TableColumn } from '@components/sortable-table/sortable-table.component';
import { ResultCodesApi } from '@openapi';

@Component({
  selector: 'app-reference-result-codes',
  standalone: true,
  imports: [ReferenceDataSearchComponent, HelpDetailsComponent],
  templateUrl: './result-codes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultCodesComponent extends ReferenceDataSearchBase<
  ResultCodeFilters,
  ResultCodeFormValue,
  ResultCodeRow
> {
  private readonly api = inject(ResultCodesApi);
  override readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(10)],
    }),
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    date: createReferenceDateControl(),
  });
  readonly columns: TableColumn[] = [
    { header: 'Code', field: 'code', sortable: true },
    { header: 'Title', field: 'title', sortable: true },
  ];

  constructor() {
    super();
    this.initialise({
      store: inject(ResultCodesStateService),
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
          code: { maxlength: 'Code must be 10 characters or fewer' },
          title: { maxlength: 'Title must be 500 characters or fewer' },
        }),
      load: ({ filters, pageNumber, pageSize, sort }) =>
        this.api
          .getResultCodes({
            ...filters,
            pageNumber,
            pageSize,
            sort: [
              `${sort.key === 'title' ? 'title' : 'code'},${sort.direction}`,
            ],
          })
          .pipe(
            map((page) => ({
              rows: page.content.map(
                (item): ResultCodeRow => ({
                  code: item.resultCode,
                  title: item.title,
                }),
              ),
              totalPages:
                page.totalPages ?? Math.ceil(page.totalElements / pageSize),
            })),
          ),
    });
  }
}
