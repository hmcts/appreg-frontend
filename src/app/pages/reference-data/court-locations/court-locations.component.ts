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
  CourtLocationFilters,
  CourtLocationFormValue,
  CourtLocationRow,
  CourtLocationsStateService,
} from './court-locations-state.service';

import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { TableColumn } from '@components/sortable-table/sortable-table.component';
import { CourtLocationsApi } from '@openapi';

@Component({
  selector: 'app-reference-court-locations',
  standalone: true,
  imports: [ReferenceDataSearchComponent, HelpDetailsComponent],
  templateUrl: './court-locations.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourtLocationsComponent extends ReferenceDataSearchBase<
  CourtLocationFilters,
  CourtLocationFormValue,
  CourtLocationRow
> {
  private readonly api = inject(CourtLocationsApi);
  override readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(10)],
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)],
    }),
    date: createReferenceDateControl(),
  });
  readonly columns: TableColumn[] = [
    { header: 'Code', field: 'code', sortable: true },
    { header: 'Name', field: 'name', sortable: true },
  ];

  constructor() {
    super();
    this.initialise({
      store: inject(CourtLocationsStateService),
      readForm: () => this.form.getRawValue(),
      writeForm: (value) => {
        const date = value.date ?? ukToday();
        this.form.setValue({ ...value, date });
        return date === value.date ? undefined : ['date'];
      },
      resetForm: () => this.form.reset({ code: '', name: '', date: ukToday() }),
      filters: () => {
        const { code, name, date } = this.form.getRawValue();
        return {
          code: code.trim() || undefined,
          name: name.trim() || undefined,
          date: date ?? undefined,
        };
      },
      validate: () =>
        buildReferenceDateSearchErrors(this.form, {
          code: { maxlength: 'Code must be 10 characters or fewer' },
          name: { maxlength: 'Name must be 100 characters or fewer' },
        }),
      load: ({ filters, pageNumber, pageSize, sort }) =>
        this.api
          .getCourtLocations({
            ...filters,
            pageNumber,
            pageSize,
            sort: [
              `${sort.key === 'name' ? 'name' : 'code'},${sort.direction}`,
            ],
          })
          .pipe(
            map((page) => ({
              rows: page.content.map(
                (item): CourtLocationRow => ({
                  code: item.locationCode,
                  name: item.name,
                }),
              ),
              totalPages:
                page.totalPages ?? Math.ceil(page.totalElements / pageSize),
            })),
          ),
    });
  }
}
