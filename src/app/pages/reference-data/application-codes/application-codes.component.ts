import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { map } from 'rxjs';

import {
  buildReferenceDateSearchErrors,
  createReferenceDateControl,
  ukToday,
} from '../shared/reference-data-date-filter';
import { ReferenceDataSearchBase } from '../shared/reference-data-search.base';
import { ReferenceDataSearchComponent } from '../shared/reference-data-search.component';

import {
  ApplicationCodeFilters,
  ApplicationCodeFormValue,
  ApplicationCodeRow,
  ApplicationCodesStateService,
} from './application-codes-state.service';

import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { TableColumn } from '@components/sortable-table/sortable-table.component';
import { ApplicationCodesApi } from '@openapi';
import { toApplicationCodeSortKey } from '@util/application-code-sort-map';

@Component({
  selector: 'app-reference-application-codes',
  standalone: true,
  imports: [ReferenceDataSearchComponent, HelpDetailsComponent],
  templateUrl: './application-codes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationCodesComponent extends ReferenceDataSearchBase<
  ApplicationCodeFilters,
  ApplicationCodeFormValue,
  ApplicationCodeRow
> {
  private readonly api = inject(ApplicationCodesApi);
  private readonly router = inject(Router);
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
    { header: 'Fee', field: 'isFeeDue', sortable: true },
    { header: 'Actions', field: 'actions', sortable: false },
  ];

  constructor() {
    super();
    this.initialise({
      store: inject(ApplicationCodesStateService),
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
          .getApplicationCodes({
            ...filters,
            pageNumber,
            pageSize,
            sort: [`${toApplicationCodeSortKey(sort.key)},${sort.direction}`],
          })
          .pipe(
            map((page) => ({
              rows: page.content.map(
                (item): ApplicationCodeRow => ({
                  code: item.applicationCode,
                  title: item.title,
                  isFeeDue: item.isFeeDue ? 'Yes' : 'No',
                  applicationCodeId: item.applicationCodeId,
                  date: filters.date,
                }),
              ),
              totalPages:
                page.totalPages ?? Math.ceil(page.totalElements / pageSize),
            })),
          ),
    });
  }
  view(row: ApplicationCodeRow): void {
    if (!row.applicationCodeId) {
      return;
    }
    void this.router.navigate(
      ['/reference-data/application-codes', row.applicationCodeId],
      { queryParams: { date: row.date } },
    );
  }
}
