import {
  ChangeDetectionStrategy,
  Component,
  OnChanges,
  SimpleChanges,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import {
  ApplicationsListDetailState,
  DetailForm,
  DetailFormGroupErrors,
  DetailFormValue,
  UpdateReq,
  clearUpdateNotificationsPatch,
} from '../util';

import { AlertComponent } from '@components/alert/alert.component';
import { ApplicationsListFormComponent } from '@components/applications-list-form/applications-list-form.component';
import { SuggestionsFacade } from '@components/applications-list-form/facade/applications-list-form.facade';
import { ErrorItem } from '@components/error-summary/error-summary.component';
import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { PageHeaderComponent } from '@components/page-header/page-header.component';
import { DETAIL_ERROR_ANCHORS } from '@constants/application-list-detail-update/error-hrefs';
import {
  CLOSE_MESSAGES,
  DETAIL_FIELD_MESSAGES,
} from '@constants/application-list-detail-update/error-messages';
import {
  ApplicationListStatus,
  ApplicationListUpdateDto,
  CourtLocationGetSummaryDto,
} from '@openapi';
import { AppListNavState } from '@shared-types/applications-list/applications-list-form';
import { handleActionLink } from '@util/action-link';
import { buildNormalizedPayload } from '@util/build-payload';
import { buildFormErrorSummary } from '@util/error-summary';
import { MojButtonMenuDirective } from '@util/moj-button-menu';
import { PlaceFieldsState } from '@util/place-fields.base';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';
import { ApplicationListRow } from '@util/types/application-list/types';
import { closeDurationError } from '@validators/applications-list-close.validator';

/**
 * Contains applications-list-detail#list-details update logic + validation
 *
 * onUpdate:
    - Input validation
    - Window confirmation of update
    - Create payload with If-match etag in header
    - PUT request sent with payload and row ID

  On close, navigate to applications-list/:id/close confirmation page
 */
@Component({
  selector: 'app-applications-list-update',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    ApplicationsListFormComponent,
    HelpDetailsComponent,
    PageHeaderComponent,
    MojButtonMenuDirective,
    AlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './applications-list-update.component.html',
  styleUrl: '../applications-list-detail.component.scss',
})
export class ApplicationsListUpdateComponent implements OnChanges {
  private readonly router = inject(Router);

  readonly submittedFieldErrors = new SubmittedFieldErrors();
  private readonly submittedCloseDurationError = signal('');
  readonly form = input.required<DetailForm>();

  readonly statusOptions = input.required<{ value: string; label: string }[]>();

  readonly placeState = input.required<PlaceFieldsState>();

  readonly id = input.required<string>();
  readonly etag = input.required<string | null>();

  readonly patchState =
    input.required<(patch: Partial<ApplicationsListDetailState>) => void>();
  readonly vm = input.required<ApplicationsListDetailState>();

  readonly setUpdateRequest = input.required<(req: UpdateReq | null) => void>();
  readonly incrementSubmitAttempt = input.required<() => void>();

  suggestionsFacade = input.required<SuggestionsFacade>();

  readonly listRow = input<ApplicationListRow | undefined>(undefined);

  readonly errorMap = DETAIL_FIELD_MESSAGES;

  readonly originalListDetails = input<Readonly<DetailFormValue> | null>(null);
  // Court id for original court to ensure the full replacement does not repalce the
  // original court
  readonly originalCourtId = input<number | undefined>(undefined);
  readonly currentCourtLocations = input<CourtLocationGetSummaryDto[]>([]);
  readonly courtLocationsLoaded = input(false);
  readonly selectedCourtId = input<number | undefined>(undefined);
  readonly updatePending = input(false);
  readonly canModifyList = input(false);

  readonly historicalCourtSaved = computed(() => {
    const savedCode = this.originalListDetails()?.court?.trim().toUpperCase();
    if (!savedCode || !this.courtLocationsLoaded()) {
      return false;
    }

    const currentCourt = this.currentCourtLocations().find(
      (court) => court.locationCode.trim().toUpperCase() === savedCode,
    );

    return (
      !currentCourt ||
      (this.originalCourtId() !== undefined &&
        currentCourt.courtId !== this.originalCourtId())
    );
  });

  readonly historicalCourtMessage = computed(
    () =>
      `The saved court ${this.originalListDetails()?.court?.trim()} shown here may have been updated or removed.`,
  );

  private readonly hrefs = {
    date: `#${DETAIL_ERROR_ANCHORS.date}`,
    time: `#${DETAIL_ERROR_ANCHORS.time}`,
    duration: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
  } as const;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['id'] || changes['form']) {
      this.submittedFieldErrors.clear(this.form());
      this.submittedCloseDurationError.set('');
    }
  }

  onUpdate(): void {
    if (!this.canModifyList()) {
      return;
    }
    this.incrementSubmitAttempt()();
    this.submittedCloseDurationError.set('');

    // reset flags/errors
    this.patchState()(clearUpdateNotificationsPatch());

    this.form().markAllAsTouched();
    this.form().updateValueAndValidity({ emitEvent: false });

    const raw = this.form().getRawValue();

    const errors = this.buildUpdateErrorSummary();
    this.submittedFieldErrors.capture(errors, this.form());
    if (errors.length) {
      this.patchState()({
        updateInvalid: true,
        errorHint: 'There is a problem',
        errorSummary: errors,
      });
      return;
    }

    // build payload
    const dur = this.form().controls.duration.value;

    // BE ignore updates to null/undefined, so if the user intentionally
    // clears the duration values then set as 0
    const durationHours = this.toNum(dur?.hours) ?? 0;
    const durationMinutes = this.toNum(dur?.minutes) ?? 0;

    // Legacy lists may not have a linked ID so only populate ID if given.
    // Undefined ID will use court code instead.
    try {
      const normalized = buildNormalizedPayload(raw);
      const payload: ApplicationListUpdateDto = {
        durationHours,
        durationMinutes,
        ...normalized,
        ...(raw.court && this.selectedCourtId() !== undefined
          ? { courtId: this.selectedCourtId() }
          : {}),
      };

      this.setUpdateRequest()({
        id: this.id(),
        payload,
        etag: this.etag(),
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.patchState()({
        updateInvalid: true,
        errorHint: msg,
      });
    }
  }

  /**
   * Validates the saved list duration before opening the close confirmation.
   * The close request is built from original server details rather than unsaved
   * form edits, and carries the current ETag through navigation.
   */
  closeUrl(): string {
    return this.router.serializeUrl(
      this.router.createUrlTree(['/applications-list', this.id(), 'close']),
    );
  }

  onCloseListClick(event?: Event): void {
    if (event instanceof MouseEvent && !handleActionLink(event)) {
      return;
    }
    if (!this.canModifyList()) {
      return;
    }
    const originalListDetails = this.originalListDetails();
    if (!originalListDetails) {
      return;
    }

    const durationError = closeDurationError(originalListDetails.duration);
    this.submittedCloseDurationError.set(durationError ?? '');
    if (durationError) {
      // Set errors in form and then build banners
      const form = this.form();
      form.controls.duration.setErrors({
        ...form.controls.duration.errors,
        closeDurationMissing: true,
        durationErrorText: durationError,
      });
      form.setErrors({
        ...form.errors,
        closeNotPermitted: { noClose: [durationError] },
      });
      this.patchState()({
        updateInvalid: true,
        errorHint: 'There is a problem',
        errorSummary: [
          {
            id: DETAIL_ERROR_ANCHORS.duration_hours,
            href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
            text: durationError,
          },
        ],
      });
      return;
    }

    // The form may contain unsaved changes so we cannot rely on those values
    // to run a close PUT request.
    const durationHours = this.toNum(originalListDetails.duration?.hours) ?? 0;
    const durationMinutes =
      this.toNum(originalListDetails.duration?.minutes) ?? 0;
    const payload: ApplicationListUpdateDto = {
      durationHours,
      durationMinutes,
      ...buildNormalizedPayload(originalListDetails),
      ...(originalListDetails.court && this.originalCourtId() !== undefined
        ? { courtId: this.originalCourtId() }
        : {}),
      status: ApplicationListStatus.CLOSED,
    };

    const state: AppListNavState = {
      listRow: this.listRow(),
      closeRequest: {
        id: this.id(),
        payload,
        etag: this.etag(),
      },
    };
    void this.router.navigate(['/applications-list', this.id(), 'close'], {
      state,
    });
  }

  // Error hightlighting/summary for closing a list
  hasCloseErrors(): boolean {
    const gErrs = this.form().errors as DetailFormGroupErrors | null;
    return (
      (gErrs?.closeNotPermitted?.noClose?.length ?? 0) > 0 ||
      !!this.serverCloseError()
    );
  }

  closeErrorText(): string {
    return this.serverCloseError()?.text ?? CLOSE_MESSAGES.closeInvalid;
  }

  hasDurationCloseError(): boolean {
    return !!this.submittedCloseDurationError();
  }

  durationCloseErrorText(): string {
    return this.submittedCloseDurationError();
  }

  private buildUpdateErrorSummary(): ErrorItem[] {
    const items = buildFormErrorSummary(this.form(), DETAIL_FIELD_MESSAGES, {
      hrefs: this.hrefs,
      priorityKeys: {
        date: ['dateInvalid', 'required'],
      },
    });

    this.replaceDurationErrors(items);
    this.addCloseValidationErrors(items);

    return this.dedupeById(items);
  }

  private serverCloseError(): ErrorItem | undefined {
    return this.vm().errorSummary.find((item) => item.id === 'status-close');
  }

  private addCloseValidationErrors(items: ErrorItem[]): void {
    const gErrs = this.form().errors as DetailFormGroupErrors | null;
    const closeReasons = gErrs?.closeNotPermitted?.noClose;
    if (!closeReasons) {
      return;
    }

    const durationHasCloseError =
      !!this.form().get('duration')?.errors?.['closeDurationMissing'];

    closeReasons.forEach((reason, idx) => {
      // Remove dupe duration errors as there's 2 durations fields
      if (
        durationHasCloseError &&
        (reason === CLOSE_MESSAGES.durationMissing ||
          reason === CLOSE_MESSAGES.durationNonPositive)
      ) {
        return;
      }

      items.push({
        // dedupeById() removes dupe IDs. For close have unique IDs
        id: `status-close-${idx + 1}`,
        href: '#status',
        text: reason,
      });
    });
  }

  /**
   * Replaces a generic duration summary item with field-specific links.
   * Hours and minutes errors take precedence over the close-duration message;
   * an unclassified duration error links to the hours field.
   *
   * @param items - Error summary items to update in place.
   */
  private replaceDurationErrors(items: ErrorItem[]): void {
    const durCtrl = this.form().get('duration');
    const errs = durCtrl?.errors as Record<string, unknown> | null;
    if (!errs) {
      return;
    }

    // remove generic duration entry if util added it
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i].id === 'duration') {
        items.splice(i, 1);
      }
    }

    const hoursText = this.getString(errs, 'hoursErrorText');
    const minsText = this.getString(errs, 'minutesErrorText');
    const durationText = this.getString(errs, 'durationErrorText');

    if (hoursText) {
      items.push({
        id: DETAIL_ERROR_ANCHORS.duration_hours,
        href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
        text: hoursText,
      });
    }

    if (minsText) {
      items.push({
        id: DETAIL_ERROR_ANCHORS.duration_minutes,
        href: `#${DETAIL_ERROR_ANCHORS.duration_minutes}`,
        text: minsText,
      });
    }

    // close validation
    if (!hoursText && !minsText && durationText) {
      items.push({
        id: DETAIL_ERROR_ANCHORS.duration_hours,
        href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
        text: durationText,
      });
      return;
    }

    // fallback: duration invalid but no part message
    if (!hoursText && !minsText) {
      const msgMap = DETAIL_FIELD_MESSAGES.duration;

      // check known keys only
      const fallbackKeys: (keyof typeof msgMap)[] = ['durationInvalid'];

      for (const k of fallbackKeys) {
        if (errs[k]) {
          items.push({
            id: DETAIL_ERROR_ANCHORS.duration_hours,
            href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
            text: msgMap[k],
          });
          break;
        }
      }
    }
  }

  private getString(obj: Record<string, unknown>, key: string): string | null {
    const v = obj[key];
    return typeof v === 'string' && v.trim() ? v : null;
  }

  private dedupeById(items: ErrorItem[]): ErrorItem[] {
    const seen = new Set<string>();
    const out: ErrorItem[] = [];

    for (const item of items) {
      if (!item.id) {
        continue;
      }
      if (seen.has(item.id)) {
        continue;
      }
      seen.add(item.id);
      out.push(item);
    }
    return out;
  }

  private toNum(v: string | number | null | undefined): number | undefined {
    if (v === null || v === undefined) {
      return undefined;
    }

    if (typeof v === 'number') {
      return Number.isFinite(v) ? v : undefined;
    }

    const s = v.trim();
    if (s === '') {
      return undefined;
    }

    const n = Number(s);
    return Number.isFinite(n) ? n : undefined;
  }
}
