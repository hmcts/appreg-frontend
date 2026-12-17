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
  FeeFilters,
  FeeFormValue,
  FeeRow,
  FeesStateService,
} from './fees-state.service';

import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { TableColumn } from '@components/sortable-table/sortable-table.component';
import { FeesApi } from '@openapi';
import { formatDate } from '@util/standard-applicant-helpers';

@Component({
  selector: 'app-reference-fees',
  standalone: true,
  imports: [ReferenceDataSearchComponent, HelpDetailsComponent],
  templateUrl: './fees.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeesComponent extends ReferenceDataSearchBase<
  FeeFilters,
  FeeFormValue,
  FeeRow
> {
  private readonly api = inject(FeesApi);
  override readonly form = new FormGroup({
    reference: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(12)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(250)],
    }),
    date: createReferenceDateControl(),
  });
  readonly columns: TableColumn[] = [
    { header: 'Reference', field: 'reference', sortable: true },
    { header: 'Description', field: 'description', sortable: true },
    { header: 'Amount', field: 'amount', sortable: true },
    { header: 'Start date', field: 'startDate', sortable: true },
    { header: 'End date', field: 'endDate', sortable: true },
  ];

  constructor() {
    super();
    this.initialise({
      store: inject(FeesStateService),
      defaultSort: { key: 'reference', direction: 'asc' },
      readForm: () => this.form.getRawValue(),
      writeForm: (value) => {
        const date = value.date ?? ukToday();
        this.form.setValue({ ...value, date });
        return date === value.date ? undefined : ['date'];
      },
      resetForm: () =>
        this.form.reset({ reference: '', description: '', date: ukToday() }),
      filters: () => {
        const { reference, description, date } = this.form.getRawValue();
        return {
          reference: reference.trim() || undefined,
          description: description.trim() || undefined,
          date: date ?? undefined,
        };
      },
      validate: () =>
        buildReferenceDateSearchErrors(this.form, {
          reference: { maxlength: 'Reference must be 12 characters or fewer' },
          description: {
            maxlength: 'Description must be 250 characters or fewer',
          },
        }),
      load: ({ filters, pageNumber, pageSize, sort }) =>
        this.api
          .getFees({
            ...filters,
            pageNumber,
            pageSize,
            sort: [`${sort.key},${sort.direction}`],
          })
          .pipe(
            map((page) => ({
              rows: page.content.map(
                (item): FeeRow => ({
                  reference: item.reference,
                  description: item.description,
                  amount:
                    item.amount === null
                      ? 'Not available'
                      : new Intl.NumberFormat('en-GB', {
                          style: 'currency',
                          currency: 'GBP',
                        }).format(item.amount / 100),
                  startDate: formatDate(item.startDate),
                  endDate: item.endDate
                    ? formatDate(item.endDate)
                    : 'No end date',
                }),
              ),
              totalPages:
                page.totalPages ?? Math.ceil(page.totalElements / pageSize),
            })),
          ),
    });
  }
}
