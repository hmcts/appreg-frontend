import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { map } from 'rxjs';

import { ReferenceDataSearchBase } from '../shared/reference-data-search.base';
import { ReferenceDataSearchComponent } from '../shared/reference-data-search.component';

import {
  ApplicationCodeFilters,
  ApplicationCodeFormValue,
  ApplicationCodeRow,
  ApplicationCodesStateService,
} from './application-codes-state.service';

import { DateInputComponent } from '@components/date-input/date-input.component';
import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { TableColumn } from '@components/sortable-table/sortable-table.component';
import { ApplicationCodesApi } from '@openapi';
import { toApplicationCodeSortKey } from '@util/application-code-sort-map';
import { buildFormErrorSummary } from '@util/error-summary';

function today(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

@Component({
  selector: 'app-reference-application-codes',
  standalone: true,
  imports: [
    ReferenceDataSearchComponent,
    HelpDetailsComponent,
    ReactiveFormsModule,
    DateInputComponent,
  ],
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
    date: new FormControl<string | null>(today(), (control) =>
      Validators.required(control),
    ),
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
      writeForm: (value) => this.form.setValue(value),
      resetForm: () => this.form.reset({ code: '', title: '', date: today() }),
      filters: () => {
        const { code, title, date } = this.form.getRawValue();
        return {
          code: code.trim() || undefined,
          title: title.trim() || undefined,
          date: date ?? undefined,
        };
      },
      validate: () => {
        const errors = buildFormErrorSummary(
          this.form,
          {
            code: { maxlength: 'Code must be 10 characters or fewer' },
            title: { maxlength: 'Title must be 500 characters or fewer' },
            date: {
              required: 'Enter day, month and year',
              dateInvalid: 'Enter a valid date',
            },
          },
          { hrefs: { date: '#active-on-day' } },
        );
        const dateError = errors.find((error) => error.id === 'date');
        const dateErrorText: unknown =
          this.form.controls.date.errors?.['dateErrorText'];
        if (dateError && typeof dateErrorText === 'string') {
          dateError.text = dateErrorText;
        }
        return errors;
      },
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
