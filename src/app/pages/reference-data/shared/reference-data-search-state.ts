import { signal } from '@angular/core';

import { ErrorItem } from '@components/error-summary/error-summary.component';

export type ReferenceDataSort = { key: string; direction: 'asc' | 'desc' };
export interface ReferenceDataSearchSnapshot<TFilters, TForm, TRow> {
  form: TForm;
  appliedFilters: TFilters;
  rows: TRow[];
  errors: ErrorItem[];
  fieldErrors: readonly ErrorItem[];
  hasSearched: boolean;
  submitted: boolean;
  currentPage: number;
  totalPages: number;
  sort: ReferenceDataSort;
  pending: boolean;
}

/** Separate injected instances keep each dataset's cached search independent. */
export class ReferenceDataSearchState<TFilters, TForm, TRow> {
  private readonly snapshot = signal<ReferenceDataSearchSnapshot<
    TFilters,
    TForm,
    TRow
  > | null>(null);

  read(): ReferenceDataSearchSnapshot<TFilters, TForm, TRow> | null {
    const snapshot = this.snapshot();
    return snapshot ? this.clone(snapshot) : null;
  }

  save(snapshot: ReferenceDataSearchSnapshot<TFilters, TForm, TRow>): void {
    this.snapshot.set(this.clone(snapshot));
  }

  private clone(
    snapshot: ReferenceDataSearchSnapshot<TFilters, TForm, TRow>,
  ): ReferenceDataSearchSnapshot<TFilters, TForm, TRow> {
    return {
      ...snapshot,
      form: { ...snapshot.form },
      appliedFilters: { ...snapshot.appliedFilters },
      rows: snapshot.rows.map((row) => ({ ...row })),
      errors: snapshot.errors.map((error) => ({ ...error })),
      fieldErrors: snapshot.fieldErrors.map((error) => ({ ...error })),
      sort: { ...snapshot.sort },
    };
  }

  reset(): void {
    this.snapshot.set(null);
  }
}
