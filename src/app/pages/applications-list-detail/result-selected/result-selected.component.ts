import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AlertComponent } from '@components/alert/alert.component';
import { focusSuccessBanner } from '@components/applications-list-entry-detail/util/banners.util';
import { mapHttpErrorToSummary } from '@components/applications-list-entry-detail/util/errors.util';
import { ApplicationEntriesResultContext } from '@components/applications-list-entry-detail/util/routing-state-util';
import { BreadcrumbsComponent } from '@components/breadcrumbs/breadcrumbs.component';
import {
  ErrorItem,
  ErrorSummaryComponent,
} from '@components/error-summary/error-summary.component';
import { ResultWordingSectionComponent } from '@components/result-wording-section/result-wording-section.component';
import { SuccessBannerComponent } from '@components/success-banner/success-banner.component';
import { APPLICATION_ENTRIES_RESULT_WORDING_COLUMNS } from '@constants/application-list-detail-bulk-operations/bulk-action';
import { ENTRY_SUCCESS_MESSAGES } from '@constants/application-list-entry/success-messages';
import { SuccessBanner } from '@core-types/banner/banner.types';
import { ResultGetDto } from '@openapi';
import { ApplicationListEntryResultsFacade } from '@services/applications-list-entry/application-list-entry-results.facade';
import { PendingResultRow } from '@shared-types/result-code/result-code-row';
import { ResultSectionSubmitPayload } from '@shared-types/result-wording-section/result-section.types';
import { onCreateErrorClick as onCreateErrorClickFn } from '@util/error-click';
import { ResultSelectedTableBase } from '@util/result-selected-table.base';

/**
 * Result Application List Entries
 * Main Component for page /applications-list/:id/result-selected
 *
 * Functionality:
 * onSubmitResults():
 * - Creates or updates Result Codes for the selected Application List Entries
 * - Displays success or mapped API validation errors
 *
 * onRemoveResult():
 * - Removes previously created Result Codes from the selected entries
 */
@Component({
  selector: 'app-result-selected',
  standalone: true,
  providers: [ApplicationListEntryResultsFacade],
  imports: [
    FormsModule,
    ReactiveFormsModule,
    BreadcrumbsComponent,
    ResultWordingSectionComponent,
    SuccessBannerComponent,
    ErrorSummaryComponent,
    AlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './result-selected.component.html',
})
export class ResultSelected
  extends ResultSelectedTableBase<ApplicationEntriesResultContext>
  implements OnInit
{
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  readonly resultsFacade = inject(ApplicationListEntryResultsFacade);

  listId!: string;
  private readonly selectedResultCode = signal<string[]>([]);

  isSubmitting = signal(false);

  successBanner = signal<SuccessBanner | null>(null);
  readonly submitAttempt = signal(0);

  errorFound = computed(() => this.errorSummaryItems().length > 0);
  errorSummaryItems = signal<ErrorItem[]>([]);

  showRemovedApplicationsAlert = signal(false);

  readonly createdEntryResults = computed(() => {
    const createdResults = this.resultsFacade.newlyCreatedEntryResults() ?? [];
    const representatives = new Map<string, ResultGetDto>();

    createdResults.forEach((result) => {
      const key = this.toLogicalResultKey(result);
      if (!representatives.has(key)) {
        representatives.set(key, result);
      }
    });

    return Array.from(representatives.values());
  });

  onCreateErrorClick = onCreateErrorClickFn;

  columns = APPLICATION_ENTRIES_RESULT_WORDING_COLUMNS;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.listId = id;
    }
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const state = history.state as {
      resultingApplications?: ApplicationEntriesResultContext[];
      removedApplicationsWarning?: boolean;
    } | null;
    this.rows = state?.resultingApplications ?? [];
    this.showRemovedApplicationsAlert.set(
      state?.removedApplicationsWarning ?? false,
    );

    if (!this.rows.length) {
      void this.router.navigate(
        this.listId
          ? ['/applications-list', this.listId]
          : ['/applications-list'],
        { replaceUrl: true },
      );
    }
  }

  onPendingChange(rows: PendingResultRow[]): void {
    this.resultsFacade.setPending(rows);

    if (!rows || rows.length === 0) {
      this.errorSummaryItems.set([]);
    }
  }

  onRemoveResult(resultId: string): void {
    if (!resultId || !this.listId) {
      return;
    }
    this.submitAttempt.update((attempt) => attempt + 1);

    this.resultsFacade.removeCreatedEntryResultGroup(
      this.listId,
      resultId,
      (results) => {
        const failedRemovals = results.filter((result) => !result.success);

        if (failedRemovals.length > 0) {
          this.applyMappedError(failedRemovals[0].error);
          return;
        }

        this.successBanner.set(ENTRY_SUCCESS_MESSAGES.resultsRemoved);
        focusSuccessBanner(this.platformId);
      },
      (err) => {
        this.applyMappedError(err);
      },
    );
  }

  private applyMappedError(err: unknown): void {
    const mapped = mapHttpErrorToSummary(err);

    this.errorSummaryItems.set(mapped.errorSummary);
  }

  onError(errors: ErrorItem[]): void {
    this.errorSummaryItems.set(errors);
    this.submitAttempt.update((attempt) => attempt + 1);
  }

  onSubmitResults(payload: ResultSectionSubmitPayload): void {
    this.submitAttempt.update((attempt) => attempt + 1);

    if (this.isSubmitting()) {
      return;
    }

    const item = [...payload.pendingToCreate, ...payload.existingToUpdate];

    if (item) {
      this.selectedResultCode.set(item.map((element) => element.resultCode));
    }

    if (!this.listId || !this.rows?.length) {
      return;
    }

    this.isSubmitting.set(true);
    this.errorSummaryItems.set([]);
    this.successBanner.set(null);

    this.resultsFacade.submitResultChangesForEntries(
      this.listId,
      this.rows.map((row) => row.id),
      payload,
      () => {
        this.isSubmitting.set(false);
        this.errorSummaryItems.set([]);

        this.successBanner.set({
          heading: 'Result codes applied successfully',
          body: `Result code(s) '${this.selectedResultCode().join(', ')}' applied successfully to application list entries`,
        });

        focusSuccessBanner(this.platformId);
      },
      (err) => {
        this.isSubmitting.set(false);
        this.successBanner.set(null);
        this.applyMappedError(err);
      },
    );
  }

  private toLogicalResultKey(result: ResultGetDto): string {
    return [
      (result.resultCode ?? '').trim(),
      this.getWordingTemplate(result),
    ].join('|');
  }

  private getWordingTemplate(result: ResultGetDto): string {
    return (result.wording?.template ?? '').trim();
  }
}
