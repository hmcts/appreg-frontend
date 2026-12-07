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
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';

import {
  ApplicationCodeFilters,
  ApplicationCodeRow,
  ApplicationCodeSort,
  ApplicationCodesStateService,
} from './application-codes-state.service';

import { DateInputComponent } from '@components/date-input/date-input.component';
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
import { ApplicationCodesApi } from '@openapi';
import { toApplicationCodeSortKey } from '@util/application-code-sort-map';
import { buildFormErrorSummary } from '@util/error-summary';
import { getProblemText } from '@util/http-error-to-text';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';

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
    ReactiveFormsModule,
    DateInputComponent,
    ErrorSummaryComponent,
    HelpDetailsComponent,
    PaginationComponent,
    SortableTableComponent,
    TextInputComponent,
  ],
  templateUrl: './application-codes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationCodesComponent {
  private readonly router = inject(Router);
  private readonly api = inject(ApplicationCodesApi);
  private readonly searchState = inject(ApplicationCodesStateService);
  private request?: Subscription;
  private appliedFilters: ApplicationCodeFilters = {};
  readonly form = new FormGroup({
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
  readonly rows = signal<ApplicationCodeRow[]>([]);
  readonly errors = signal<ErrorItem[]>([]);
  readonly loading = signal(false);
  readonly hasSearched = signal(false);
  readonly submitted = signal(false);
  readonly submitAttempt = signal(0);
  readonly fieldErrors = new SubmittedFieldErrors();
  readonly currentPage = signal(0);
  readonly totalPages = signal(0);
  readonly sort = signal<ApplicationCodeSort>({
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
    this.errors.set(errors);
    this.fieldErrors.capture(errors, this.form);
    if (this.form.invalid) {
      return;
    }
    const { code, title, date } = this.form.getRawValue();
    this.appliedFilters = {
      code: code.trim() || undefined,
      title: title.trim() || undefined,
      date: date!,
    };
    this.hasSearched.set(true);
    this.load(0);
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

  clear(): void {
    this.searchState.snapshot = null;
    this.request?.unsubscribe();
    this.form.reset({ code: '', title: '', date: today() });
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

  onSortChange(sort: ApplicationCodeSort): void {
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
      .getApplicationCodes({
        ...this.appliedFilters,
        pageNumber,
        pageSize: this.pageSize,
        sort: [`${toApplicationCodeSortKey(sort.key)},${sort.direction}`],
      })
      .subscribe({
        next: (page) => {
          this.rows.set(
            page.content.map((item) => ({
              code: item.applicationCode,
              title: item.title,
              isFeeDue: item.isFeeDue ? 'Yes' : 'No',
              applicationCodeId: item.applicationCodeId,
              date: this.appliedFilters.date,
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
