import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Subscription } from 'rxjs';

import {
  CourtLocationFilters,
  CourtLocationSort,
  CourtLocationsStateService,
} from './court-locations-state.service';

import {
  ErrorItem,
  ErrorSummaryComponent,
} from '@components/error-summary/error-summary.component';
import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { PaginationComponent } from '@components/pagination/pagination.component';
import {
  SortableTableComponent,
  TableColumn,
} from '@components/sortable-table/sortable-table.component';
import { TextInputComponent } from '@components/text-input/text-input.component';
import { CourtLocationsApi } from '@openapi';
import { buildFormErrorSummary } from '@util/error-summary';
import { getProblemText } from '@util/http-error-to-text';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';

@Component({
  selector: 'app-reference-court-locations',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ErrorSummaryComponent,
    HelpDetailsComponent,
    PaginationComponent,
    SortableTableComponent,
    TextInputComponent,
  ],
  templateUrl: './court-locations.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourtLocationsComponent {
  private readonly api = inject(CourtLocationsApi);
  private readonly searchState = inject(CourtLocationsStateService);
  private request?: Subscription;
  private appliedFilters: CourtLocationFilters = {};
  readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(10)],
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)],
    }),
  });
  readonly columns: TableColumn[] = [
    { header: 'Code', field: 'code', sortable: true },
    { header: 'Name', field: 'name', sortable: true },
  ];
  readonly rows = signal<{ code: string; name: string }[]>([]);
  readonly errors = signal<ErrorItem[]>([]);
  readonly loading = signal(false);
  readonly hasSearched = signal(false);
  readonly submitted = signal(false);
  readonly submitAttempt = signal(0);
  readonly fieldErrors = new SubmittedFieldErrors();
  readonly currentPage = signal(0);
  readonly totalPages = signal(0);
  readonly sort = signal<CourtLocationSort>({
    key: 'code',
    direction: 'asc',
  });
  readonly pageSize = 10;

  constructor() {
    const saved = this.searchState.snapshot;
    if (saved) {
      this.form.setValue(saved.form);
      this.appliedFilters = { ...saved.appliedFilters };
      this.rows.set(saved.rows);
      this.errors.set(saved.errors);
      this.fieldErrors.capture(saved.fieldErrors);
      this.hasSearched.set(saved.hasSearched);
      this.submitted.set(saved.submitted);
      this.currentPage.set(saved.currentPage);
      this.totalPages.set(saved.totalPages);
      this.sort.set({ ...saved.sort });
      if (saved.pending) {
        this.load(saved.currentPage);
      }
    }
    inject(DestroyRef).onDestroy(() => {
      this.searchState.snapshot = {
        form: this.form.getRawValue(),
        appliedFilters: { ...this.appliedFilters },
        rows: this.rows(),
        errors: this.errors(),
        fieldErrors: this.fieldErrors.items(),
        hasSearched: this.hasSearched(),
        submitted: this.submitted(),
        currentPage: this.currentPage(),
        totalPages: this.totalPages(),
        sort: { ...this.sort() },
        pending: this.loading(),
      };
      this.request?.unsubscribe();
    });
  }

  search(): void {
    this.request?.unsubscribe();
    this.loading.set(false);
    this.submitted.set(true);
    this.submitAttempt.update((value) => value + 1);
    this.form.markAllAsTouched();
    this.form.updateValueAndValidity({ emitEvent: false });
    const errors = buildFormErrorSummary(this.form, {
      code: { maxlength: 'Code must be 10 characters or fewer' },
      name: { maxlength: 'Name must be 100 characters or fewer' },
    });
    this.errors.set(errors);
    this.fieldErrors.capture(errors, this.form);
    if (this.form.invalid) {
      return;
    }
    const { code, name } = this.form.getRawValue();
    this.appliedFilters = {
      code: code.trim() || undefined,
      name: name.trim() || undefined,
    };
    this.hasSearched.set(true);
    this.load(0);
  }

  clear(): void {
    this.searchState.snapshot = null;
    this.request?.unsubscribe();
    this.form.reset({ code: '', name: '' });
    this.fieldErrors.clear(this.form);
    this.appliedFilters = {};
    this.rows.set([]);
    this.errors.set([]);
    this.loading.set(false);
    this.hasSearched.set(false);
    this.submitted.set(false);
    this.currentPage.set(0);
    this.totalPages.set(0);
    this.sort.set({ key: 'code', direction: 'asc' });
  }

  onSortChange(sort: CourtLocationSort): void {
    if (!this.hasSearched()) {
      return;
    }
    this.sort.set(sort);
    this.load(0);
  }

  onPageChange(page: number): void {
    if (
      !this.hasSearched() ||
      this.loading() ||
      page < 0 ||
      page >= this.totalPages()
    ) {
      return;
    }
    this.load(page);
  }

  private load(pageNumber: number): void {
    this.request?.unsubscribe();
    this.currentPage.set(pageNumber);
    this.errors.set([...this.fieldErrors.items()]);
    this.loading.set(true);
    const sort = this.sort();
    this.request = this.api
      .getCourtLocations({
        ...this.appliedFilters,
        pageNumber,
        pageSize: this.pageSize,
        sort: [`${sort.key === 'name' ? 'name' : 'code'},${sort.direction}`],
      })
      .subscribe({
        next: (page) => {
          this.rows.set(
            page.content.map((item) => ({
              code: item.locationCode,
              name: item.name,
            })),
          );
          this.totalPages.set(
            page.totalPages ?? Math.ceil(page.totalElements / this.pageSize),
          );
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.rows.set([]);
          this.totalPages.set(0);
          this.errors.set([
            ...this.fieldErrors.items(),
            { text: getProblemText(error) },
          ]);
          this.loading.set(false);
        },
      });
  }
}
