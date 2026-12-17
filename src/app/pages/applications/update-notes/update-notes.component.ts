import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Observable, map, of, switchMap } from 'rxjs';

import { mapToRow } from '../util/table-mapper';

import { BreadcrumbsComponent } from '@components/breadcrumbs/breadcrumbs.component';
import {
  ErrorItem,
  ErrorSummaryComponent,
} from '@components/error-summary/error-summary.component';
import { GovukTextareaComponent } from '@components/govuk-textarea/govuk-textarea.component';
import { SuccessBannerComponent } from '@components/success-banner/success-banner.component';
import { DateTimePipe } from '@core/pipes/dateTime.pipe';
import {
  ApplicationListEntriesApi,
  BulkActionSelectionType,
  BulkActionType,
  EntryGetDetailDto,
} from '@openapi';
import {
  focusErrorSummary,
  onCreateErrorClick as onCreateErrorClickFn,
} from '@util/error-click';
import { formatPartyName, returnOrgName } from '@util/string-helpers';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';

export type UpdateNotesApplicationContext = {
  id: string;
  sequenceNumber?: number;
  applicant: string | null;
  date?: string | null;
  fee?: string | null;
  respondent: string | null;
  resulted?: string | null;
  title: string | null;
  applicationCode?: string | null;
};

type ApplicationContextTableRow = {
  label: string;
  value: string;
  format?: 'date';
};

const MAX_APPLICATION_NOTES_LENGTH = 3000;

/**
 * Update Notes
 * Main Component for page /applications-list/:listId/update-notes/:entryId
 *
 * Note:
 * Only Application List Entries belonging to CLOSED Application Lists can have
 * additional notes appended.
 *
 * Functionality:
 * onSaveAdditionalNotes():
 * - Validates additional notes against the remaining character limit
 * - PUT request to append additional notes to the selected Application List Entry
 * - Updates the displayed notes and shows a success banner on completion
 *
 * loadEntry():
 * - GET request to retrieve the latest Application List Entry details
 * - Loads the selected entry summary when navigation state is unavailable
 *
 * - Validation rules:
 *   - Additional notes must fit within the 3,000-character total, including existing notes and their separator.
 */
@Component({
  selector: 'app-update-notes',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterModule,
    BreadcrumbsComponent,
    ErrorSummaryComponent,
    GovukTextareaComponent,
    SuccessBannerComponent,
    DateTimePipe,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './update-notes.component.html',
})
export class UpdateNotesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly entriesApi = inject(ApplicationListEntriesApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  listId = '';
  entryId = '';

  readonly context = signal<UpdateNotesApplicationContext | null>(null);
  readonly errorSummaryItems = signal<ErrorItem[]>([]);
  private readonly submittedFieldErrors = new SubmittedFieldErrors();
  readonly successMessage = signal<string | null>(null);
  readonly isSubmitting = signal(false);
  readonly hasLoadedEntry = signal(false);
  private readonly applicationNotesLength = signal(0);

  onCreateErrorClick = onCreateErrorClickFn;

  readonly applicationContextRows = computed(
    (): ApplicationContextTableRow[] => {
      const application = this.context();

      if (!application) {
        return [];
      }

      return [
        this.toContextRow('Applicant', application.applicant),
        this.toContextRow('Respondent', application.respondent),
        this.toContextRow('Application code', application.applicationCode),
        this.toContextRow('Application title', application.title),
        this.toContextRow('Date', application.date, 'date'),
        this.toContextRow('Fee', application.fee),
        this.toContextRow('Resulted', application.resulted),
      ].filter((row): row is ApplicationContextTableRow => row !== null);
    },
  );

  readonly additionalNotesCharacterLimit = computed(() =>
    Math.max(
      MAX_APPLICATION_NOTES_LENGTH -
        this.applicationNotesLength() -
        this.appendedNotesSeparatorLength(),
      0,
    ),
  );

  readonly form = new FormGroup({
    applicationNotes: new FormControl<string | null>({
      value: '',
      disabled: true,
    }),
    additionalNotes: new FormControl<string | null>('', [
      Validators.maxLength(MAX_APPLICATION_NOTES_LENGTH),
    ]),
  });

  ngOnInit(): void {
    this.listId = this.route.snapshot.paramMap.get('id') ?? '';
    this.entryId = this.route.snapshot.paramMap.get('entryId') ?? '';

    if (!this.listId || !this.entryId) {
      void this.router.navigate(['/applications']);
      return;
    }

    if (isPlatformBrowser(this.platformId)) {
      this.context.set(this.readNavigationContext());
      this.loadEntry();
    }
  }

  private readNavigationContext(): UpdateNotesApplicationContext | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    const state = history.state as {
      updateNotesApplication?: UpdateNotesApplicationContext;
    } | null;
    const context = state?.updateNotesApplication;
    return context?.id === this.entryId ? context : null;
  }

  private toContextRow(
    label: string,
    value: string | null | undefined,
    format?: ApplicationContextTableRow['format'],
  ): ApplicationContextTableRow | null {
    const trimmedValue = value?.trim();

    return trimmedValue ? { label, value: trimmedValue, format } : null;
  }

  private loadEntry(): void {
    this.entriesApi
      .getApplicationListEntryFromClosedList({
        listId: this.listId,
        entryId: this.entryId,
      })
      .pipe(
        switchMap((entry) =>
          this.loadApplicationContext().pipe(
            map((context) => ({ entry, context })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ entry, context }) => this.applyEntry(entry, context),
        error: () => {
          this.errorSummaryItems.set([
            { text: 'Unable to load application notes' },
          ]);
        },
      });
  }

  private loadApplicationContext(): Observable<UpdateNotesApplicationContext> {
    const context = this.context();
    if (context) {
      return of(context);
    }

    return this.entriesApi
      .applicationListEntryBulkActionPreview({
        listId: this.listId,
        applicationListEntryBulkActionPreviewRequestDto: {
          action: BulkActionType.UPDATE_NOTES,
          selection: {
            selectionType: BulkActionSelectionType.IDS,
            entryIds: [this.entryId],
          },
        },
      })
      .pipe(
        map(({ entries }) => {
          const entry = entries.find(({ id }) => id === this.entryId);
          if (!entry) {
            throw new Error('Selected application is missing from the summary');
          }
          return mapToRow(entry);
        }),
      );
  }

  isAdditionalNotesInvalid(): boolean {
    return this.submittedFieldErrors.hasError('additional-notes');
  }

  additionalNotesError(): string | null {
    return this.submittedFieldErrors.errorFor('additional-notes')?.text ?? null;
  }

  onSaveAdditionalNotes(): void {
    if (!this.hasLoadedEntry() || this.isSubmitting()) {
      return;
    }

    const control = this.form.controls.additionalNotes;
    control.markAsTouched();
    control.updateValueAndValidity();
    this.successMessage.set(null);

    const localErrors = control.invalid
      ? [
          {
            id: 'additional-notes',
            href: '#additional-notes',
            text: control.hasError('maxlength')
              ? `Additional notes must be ${this.additionalNotesCharacterLimit()} characters or fewer`
              : 'Enter valid additional notes',
          },
        ]
      : [];
    this.submittedFieldErrors.capture(localErrors);
    if (localErrors.length) {
      this.errorSummaryItems.set(localErrors);
      focusErrorSummary(this.platformId);
      return;
    }

    if (!this.listId || !this.entryId) {
      this.errorSummaryItems.set([
        { text: 'Unable to save notes. Please try again later' },
      ]);
      focusErrorSummary(this.platformId);
      return;
    }

    this.isSubmitting.set(true);
    this.errorSummaryItems.set([]);

    this.entriesApi
      .updateClosedApplicationListEntry(
        {
          listId: this.listId,
          entryId: this.entryId,
          entryUpdateClosedDto: {
            additionalNotes: control.value ?? '',
          },
        },
        'body',
        false,
        { transferCache: false },
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: unknown) => {
          this.isSubmitting.set(false);
          this.errorSummaryItems.set([]);
          this.applySavedAdditionalNotes(response, control.value ?? '');
          this.successMessage.set('Application entry updated successfully');
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.handleSaveError(err);
        },
      });
  }

  private handleSaveError(err: unknown): void {
    const status = err instanceof HttpErrorResponse ? err.status : undefined;
    const text = this.getSaveErrorMessage(status);

    this.successMessage.set(null);
    this.errorSummaryItems.set([{ text }]);
    focusErrorSummary(this.platformId);
  }

  private getSaveErrorMessage(status: number | undefined): string {
    if (status === 404) {
      return 'Application list entry not found';
    }

    if (status === 409) {
      return 'Application list entry cannot be updated in its current state';
    }

    return 'Unable to save notes. Please try again later';
  }

  private applySavedAdditionalNotes(
    response: unknown,
    additionalNotes: string,
  ): void {
    const returnedNotes = this.getReturnedNotes(response);
    const currentNotes = this.form.controls.applicationNotes.value ?? '';
    const updatedNotes =
      returnedNotes ??
      this.appendAdditionalNotes(currentNotes, additionalNotes);

    this.setApplicationNotes(updatedNotes);
    this.form.controls.additionalNotes.setValue('');
    this.form.controls.additionalNotes.markAsPristine();
    this.form.controls.additionalNotes.markAsUntouched();
  }

  private getReturnedNotes(response: unknown): string | null {
    if (!response || typeof response !== 'object') {
      return null;
    }

    const notes = (response as { notes?: unknown }).notes;
    return typeof notes === 'string' ? notes : null;
  }

  private appendAdditionalNotes(
    currentNotes: string,
    additionalNotes: string,
  ): string {
    if (!additionalNotes) {
      return currentNotes;
    }

    return currentNotes
      ? `${currentNotes} ${additionalNotes}`
      : additionalNotes;
  }

  private applyEntry(
    entry: EntryGetDetailDto,
    context: UpdateNotesApplicationContext,
  ): void {
    this.errorSummaryItems.set([]);
    this.setApplicationNotes(entry.notes ?? '');
    this.hasLoadedEntry.set(true);
    this.form.controls.additionalNotes.setValue('');

    this.context.set({
      ...context,
      id: entry.id,
      applicant: entry.standardApplicantCode?.trim()
        ? returnOrgName(entry.applicant) || entry.standardApplicantCode.trim()
        : context.applicant || formatPartyName(entry.applicant),
      respondent: context.respondent || formatPartyName(entry.respondent),
      applicationCode: entry.applicationCode,
    });
  }

  private setApplicationNotes(notes: string): void {
    const normalizedNotes = notes.trim() ? notes : '';
    this.form.controls.applicationNotes.setValue(normalizedNotes);
    this.applicationNotesLength.set(normalizedNotes.length);
    this.updateAdditionalNotesValidator();
  }

  private updateAdditionalNotesValidator(): void {
    const control = this.form.controls.additionalNotes;
    control.setValidators([
      Validators.maxLength(this.additionalNotesCharacterLimit()),
    ]);
    control.updateValueAndValidity({ emitEvent: false });
  }

  private appendedNotesSeparatorLength(): number {
    return this.applicationNotesLength() > 0 ? 1 : 0;
  }
}
