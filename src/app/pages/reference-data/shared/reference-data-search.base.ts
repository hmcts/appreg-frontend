import { DestroyRef, Directive, computed, inject } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Observable, Subscription } from 'rxjs';

import {
  ReferenceDataSearchState,
  ReferenceDataSort,
} from './reference-data-search-state';

import { ErrorItem } from '@components/error-summary/error-summary.component';
import { Row } from '@core-types/table/row.types';
import { getProblemText } from '@util/http-error-to-text';
import { createSignalState } from '@util/signal-state-helpers';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';

export interface ReferenceDataPage<TRow> {
  rows: TRow[];
  totalPages: number;
}
export interface ReferenceDataQuery<TFilters> {
  filters: TFilters;
  pageNumber: number;
  pageSize: number;
  sort: ReferenceDataSort;
}
interface SearchDefinition<TFilters, TForm, TRow> {
  defaultSort?: ReferenceDataSort;
  store: ReferenceDataSearchState<TFilters, TForm, TRow>;
  readForm: () => TForm;
  writeForm: (value: TForm) => readonly string[] | void;
  resetForm: () => void;
  filters: () => TFilters;
  validate: () => ErrorItem[];
  load: (
    query: ReferenceDataQuery<TFilters>,
  ) => Observable<ReferenceDataPage<TRow>>;
}

/** Presentation contract keeps the layout independent of dataset API types. */
export interface ReferenceDataSearchView {
  form: FormGroup;
  rows: () => Row[];
  errors: () => ErrorItem[];
  loading: () => boolean;
  hasSearched: () => boolean;
  submitted: () => boolean;
  submitAttempt: () => number;
  currentPage: () => number;
  totalPages: () => number;
  sort: () => ReferenceDataSort;
  fieldErrors: SubmittedFieldErrors;
  search(): void;
  clear(): void;
  onSortChange(sort: ReferenceDataSort): void;
  onPageChange(page: number): void;
}

const initialState = <TRow>() => ({
  rows: [] as TRow[],
  errors: [] as ErrorItem[],
  loading: false,
  hasSearched: false,
  submitted: false,
  submitAttempt: 0,
  currentPage: 0,
  totalPages: 0,
  sort: { key: 'code', direction: 'asc' } as ReferenceDataSort,
});

@Directive()
export abstract class ReferenceDataSearchBase<
  TFilters,
  TForm,
  TRow extends Row,
> implements ReferenceDataSearchView {
  abstract readonly form: FormGroup;
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = createSignalState(initialState<TRow>());
  private definition!: SearchDefinition<TFilters, TForm, TRow>;
  private appliedFilters: TFilters | null = null;
  private request?: Subscription;
  readonly rows = computed(() => this.state.vm().rows);
  readonly errors = computed(() => this.state.vm().errors);
  readonly loading = computed(() => this.state.vm().loading);
  readonly hasSearched = computed(() => this.state.vm().hasSearched);
  readonly submitted = computed(() => this.state.vm().submitted);
  readonly submitAttempt = computed(() => this.state.vm().submitAttempt);
  readonly currentPage = computed(() => this.state.vm().currentPage);
  readonly totalPages = computed(() => this.state.vm().totalPages);
  readonly sort = computed(() => this.state.vm().sort);
  readonly fieldErrors = new SubmittedFieldErrors();
  readonly pageSize = 10;

  /** Called only after the concrete page has constructed its form and API dependencies. */
  protected initialise(
    definition: SearchDefinition<TFilters, TForm, TRow>,
  ): void {
    this.definition = definition;
    this.state.patch({
      sort: definition.defaultSort ?? initialState<TRow>().sort,
    });
    const saved = definition.store.read();
    if (saved) {
      const defaultedFields = definition.writeForm(saved.form) ?? [];
      const keepError = ({ id }: ErrorItem) =>
        id === undefined || !defaultedFields.includes(id);
      this.appliedFilters = saved.appliedFilters;
      this.fieldErrors.capture(saved.fieldErrors.filter(keepError));
      this.state.patch({
        rows: saved.rows,
        errors: saved.errors.filter(keepError),
        hasSearched: saved.hasSearched,
        submitted: saved.submitted,
        currentPage: saved.currentPage,
        totalPages: saved.totalPages,
        sort: saved.sort,
      });
      if (saved.pending) {
        this.load(saved.currentPage);
      }
    }
    this.destroyRef.onDestroy(() => {
      definition.store.save({
        form: definition.readForm(),
        appliedFilters: this.appliedFilters ?? definition.filters(),
        rows: this.rows(),
        errors: this.errors(),
        fieldErrors: this.fieldErrors.items(),
        hasSearched: this.hasSearched(),
        submitted: this.submitted(),
        currentPage: this.currentPage(),
        totalPages: this.totalPages(),
        sort: this.sort(),
        pending: this.loading(),
      });
      this.request?.unsubscribe();
    });
  }

  search(): void {
    this.request?.unsubscribe();
    this.state.patch({
      loading: false,
      submitted: true,
      submitAttempt: this.submitAttempt() + 1,
    });
    this.form.markAllAsTouched();
    this.form.updateValueAndValidity({ emitEvent: false });
    const errors = this.definition.validate();
    this.state.patch({ errors });
    this.fieldErrors.capture(errors, this.form);
    if (this.form.invalid) {
      return;
    }
    this.appliedFilters = this.definition.filters();
    this.state.patch({ hasSearched: true });
    this.load(0);
  }

  clear(): void {
    this.request?.unsubscribe();
    this.definition.store.reset();
    this.definition.resetForm();
    this.fieldErrors.clear(this.form);
    this.appliedFilters = null;
    this.state.patch({
      ...initialState<TRow>(),
      sort: this.definition.defaultSort ?? initialState<TRow>().sort,
      submitAttempt: this.submitAttempt(),
    });
  }

  onSortChange(sort: ReferenceDataSort): void {
    if (!this.hasSearched()) {
      return;
    }
    this.state.patch({ sort });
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
    if (this.appliedFilters === null) {
      return;
    }
    // Cancel synchronously, including when Clear is clicked before the next change-detection cycle.
    this.request?.unsubscribe();
    this.state.patch({
      currentPage: pageNumber,
      errors: [...this.fieldErrors.items()],
      loading: true,
    });
    this.request = this.definition
      .load({
        filters: this.appliedFilters,
        pageNumber,
        pageSize: this.pageSize,
        sort: this.sort(),
      })
      .subscribe({
        next: (page) =>
          this.state.patch({
            rows: page.rows,
            totalPages: page.totalPages,
            loading: false,
          }),
        error: (error: unknown) =>
          this.state.patch({
            rows: [],
            totalPages: 0,
            errors: [
              ...this.fieldErrors.items(),
              { text: getProblemText(error) },
            ],
            loading: false,
          }),
      });
  }
}
