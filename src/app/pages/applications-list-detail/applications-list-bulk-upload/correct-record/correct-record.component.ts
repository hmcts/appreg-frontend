import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { CorrectionField } from '../util/bulk-upload-corrections';

import { ErrorSummaryComponent } from '@components/error-summary/error-summary.component';
import { SuggestionsComponent } from '@components/suggestions/suggestions.component';
import {
  SuggestionsItem,
  toStandardApplicantSuggestions,
} from '@components/suggestions/suggestions.types';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { filterApplicationCodeSuggestions } from '@util/application-title-suggestions';
import { trimStringToLowerCase } from '@util/string-helpers';

@Component({
  selector: 'app-bulk-upload-correct-record',
  imports: [ErrorSummaryComponent, NgTemplateOutlet, SuggestionsComponent],
  templateUrl: './correct-record.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class CorrectRecordComponent implements AfterViewInit {
  readonly rowNumber = input.required<number>();
  readonly fields = input.required<CorrectionField[]>();
  readonly saveRecord = output<ReadonlyMap<number, string>>();
  readonly cancelEdit = output<void>();
  readonly draftChanged = output<boolean>();
  readonly draft = signal<ReadonlyMap<number, string>>(new Map());
  readonly submitAttempt = signal(0);
  readonly localErrors = signal<{ text: string; href: string }[]>([]);
  readonly respondentFields = computed(() =>
    this.fields().filter((field) => field.header.startsWith('RESP_')),
  );
  readonly respondentErrors = computed(() => [
    ...new Set(this.fields().flatMap((field) => field.groupMessages)),
  ]);
  readonly errorItems = computed(() => [
    ...this.respondentErrors().map((text) => ({
      text,
      href: '#csv-respondent-details',
    })),
    ...this.fields()
      .filter((field) => field.messages.length)
      .map((field) => ({
        text: `${field.label}: ${field.messages.join(' ')}`,
        href: `#csv-field-${field.column}`,
      })),
  ]);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);

  // Needed for suggestions for applicant/application codes
  private readonly referenceData = inject(ReferenceDataFacade);
  private readonly standardApplicantCodes = computed(() =>
    toStandardApplicantSuggestions(
      this.referenceData.standardApplicants().map(({ code }) => code),
    ),
  );

  // Set suggestions for applicant/application codes if editable
  readonly codeSuggestions = computed(() => {
    const suggestions = new Map<number, SuggestionsItem[]>();
    for (const field of this.fields().filter(({ editable }) => editable)) {
      const query =
        this.draft().get(field.column) ??
        this.codeWithoutWhitespace(field.value);

      if (field.header === 'APPLICATION_CODE') {
        suggestions.set(
          field.column,
          filterApplicationCodeSuggestions(query, this.referenceData),
        );
      } else if (field.header === 'APPLICANT_CODE') {
        const normalizedQuery = trimStringToLowerCase(query);
        suggestions.set(
          field.column,
          normalizedQuery
            ? this.standardApplicantCodes().filter(({ label }) =>
                trimStringToLowerCase(label).includes(normalizedQuery),
              )
            : [],
        );
      }
    }
    return suggestions;
  });

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.document.getElementById('correct-record-heading')?.focus();
    }
  }

  value(field: CorrectionField): string {
    return this.draft().get(field.column) ?? field.value;
  }

  change(field: CorrectionField, value: string): void {
    const draft = new Map(this.draft());
    if (value === field.value) {
      draft.delete(field.column);
    } else {
      draft.set(field.column, value);
    }
    this.draft.set(draft);
    this.draftChanged.emit(draft.size > 0);
  }

  save(): void {
    this.submitAttempt.update((value) => value + 1);
    const editableFields = this.fields().filter(({ editable }) => editable);

    const errors = editableFields
      .filter((field) => this.value(field).includes('\u0000'))
      .map((field) => ({
        text: `${field.label} contains an unsupported character.`,
        href: `#csv-field-${field.column}`,
      }));

    this.localErrors.set(errors);

    if (errors.length) {
      return;
    }

    const values = new Map<number, string>();
    for (const field of editableFields) {
      const value = this.value(field);
      const correctedValue =
        field.header === 'APPLICANT_CODE' || field.header === 'APPLICATION_CODE'
          ? this.codeWithoutWhitespace(value)
          : value;

      if (correctedValue !== field.value) {
        values.set(field.column, correctedValue);
      }
    }
    this.saveRecord.emit(values);
  }

  codeWithoutWhitespace(value: string): string {
    return value.replace(/\s/g, '');
  }
}
