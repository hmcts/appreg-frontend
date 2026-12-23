import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  EnvironmentInjector,
  OnInit,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { EMPTY, merge } from 'rxjs';
import { take } from 'rxjs/operators';

import {
  APPLICATIONS_LIST_COLUMNS_ACTION,
  APPLICATIONS_LIST_ERROR_MESSAGES,
  APPLICATIONS_LIST_FORM_ERROR_MESSAGES,
  APPLICATION_LIST_SORT_MAP,
} from '../../shared/constants/applications-list/applications-list.constants';

import {
  ApplicationsListState,
  clearNotificationsPatch,
  initialApplicationsListState,
} from './util/applications-list.state';
import { statusSummary } from './util/delete-status';
import { loadQuery } from './util/load-query';

import { ApplicationListAgeComponent } from '@components/application-list-age/application-list-age.component';
import { toRow } from '@components/applications-list-entry-detail/util/routing-state-util';
import { ApplicationsListFormComponent } from '@components/applications-list-form/applications-list-form.component';
import { buildSuggestionsFacade } from '@components/applications-list-form/facade/applications-list-form.facade';
import { AsyncJobProgressComponent } from '@components/async-job-progress/async-job-progress.component';
import { ErrorSummaryComponent } from '@components/error-summary/error-summary.component';
import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { NotificationBannerComponent } from '@components/notification-banner/notification-banner.component';
import { PageHeaderComponent } from '@components/page-header/page-header.component';
import { PaginationComponent } from '@components/pagination/pagination.component';
import {
  SortableTableComponent,
  TableColumn,
} from '@components/sortable-table/sortable-table.component';
import { SuccessBannerComponent } from '@components/success-banner/success-banner.component';
import {
  ApplicationListGetFilterDto,
  ApplicationListGetSummaryDto,
  ApplicationListStatus,
  ApplicationListsApi,
  GetApplicationListsRequestParams,
  PrintApplicationListsRequestParams,
} from '@openapi';
import { ApplicationListRecordsService } from '@services/applications-list/application-list-records.service';
import { ApplicationsListFormService } from '@services/applications-list/applications-list-form.service';
import { buildErrorSummary } from '@services/applications-list/build-applications-list-error-summary';
import {
  ApplicationListSearchFormService,
  DEFAULT_STATE,
  SearchFormValue,
} from '@services/applications-list/searchform/application-list-search-form.service';
import { PdfService } from '@services/pdf.service';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { BulkPrintRequest } from '@shared-types/pdf/pdf.types';
import { handleActionLink } from '@util/action-link';
import { onCreateErrorClick as onCreateErrorClickFn } from '@util/error-click';
import { getProblemText } from '@util/http-error-to-text';
import { MojButtonMenuDirective } from '@util/moj-button-menu';
import { handlePrintContinuous, handlePrintPage } from '@util/pdf-utils';
import { PlaceFieldsBase } from '@util/place-fields.base';
import { createSignalState, setupLoadEffect } from '@util/signal-state-helpers';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';
import { withDisabledColumnSort } from '@util/table-column-sort';
import { ApplicationListRow } from '@util/types/application-list/types';
import { addLocationValidatorsToForm } from '@validators/add-location-validators-to-form';

type DeleteFlash = { kind: 'success' } | { kind: 'error'; code: number };

/**
 * Applications List
 * Main Component for page /applications-list
 *
 * Functionality:
 * onSubmit():
 * - GET request to Spring API which returns applications lists based on given params
 * - Populates query based on fields that are  !null/!undefined/!defaultValue
 *
 * Delete:
 * - Handled in applications-list-delete component
 *
 * onPrintPage():
 * - Fetch list by id and generate a paged PDF in the browser
 * - If list is empty/missing or PDF fails, show inline message
 *
 * onPrintContinuous():
 * - Fetch list by id and generate a continuous PDF in the browser (uses isClosed which changes the title)
 * - If list is empty or PDF fails, show inline message
 */
@Component({
  selector: 'app-applications-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    PaginationComponent,
    SortableTableComponent,
    SuccessBannerComponent,
    ErrorSummaryComponent,
    NotificationBannerComponent,
    MojButtonMenuDirective,
    PageHeaderComponent,
    ApplicationListAgeComponent,
    ApplicationsListFormComponent,
    AsyncJobProgressComponent,
    HelpDetailsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './applications-list.component.html',
  styleUrl: './applications-list.component.scss',
})
export class ApplicationsList extends PlaceFieldsBase implements OnInit {
  readonly searchStatus = signal('');
  // APIs
  private readonly platformId = inject(PLATFORM_ID);
  private readonly appListsApi = inject(ApplicationListsApi);
  private readonly refFacade = inject(ReferenceDataFacade);
  private readonly pdf = inject(PdfService);
  private readonly searchForm = inject(ApplicationListSearchFormService);
  private readonly formSvc = inject(ApplicationsListFormService);
  private readonly searchDestroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  // Initialise signal state
  private readonly appListSignalState =
    createSignalState<ApplicationsListState>(initialApplicationsListState);
  private readonly appListState = this.appListSignalState.state;
  readonly vm = this.appListSignalState.vm;
  private readonly storedRecordsState = inject(ApplicationListRecordsService);
  readonly storedRecordsVm = this.storedRecordsState.vm;
  readonly searchSummaryItems = computed(() => [
    ...(this.storedRecordsVm().submitted
      ? [...this.submittedFieldErrors.items(), ...this.vm().searchErrors]
      : []),
    ...this.referenceDataErrorItems(),
  ]);

  readonly searchFormState = this.searchForm.state;

  // allows you to initialise effect in ngOnInit()
  private readonly envInjector = inject(EnvironmentInjector);

  readonly errorMap = APPLICATIONS_LIST_FORM_ERROR_MESSAGES;
  onCreateErrorClick = onCreateErrorClickFn; // Clickable error summary hints

  // Create form
  override form = this.formSvc.createSearchForm(true);

  suggestionsFacade = buildSuggestionsFacade(this);

  // API signals
  private readonly loadRequest =
    signal<GetApplicationListsRequestParams | null>(null);
  private readonly printRequest = signal<BulkPrintRequest | null>(null);

  readonly submittedFieldErrors = new SubmittedFieldErrors();
  readonly submitAttempt = signal(0);
  readonly listIsClosed = signal(false);

  disableSearchButton = signal(false);

  private readonly appliedFilters = computed(
    () => this.appListState().appliedFilters,
  );

  private readonly columnsState = computed(() =>
    withDisabledColumnSort(
      APPLICATIONS_LIST_COLUMNS_ACTION,
      this.disabledSortColumns,
    ),
  );

  get columns(): TableColumn[] {
    return this.columnsState();
  }
  get disabledSortColumns(): readonly string[] {
    return this.filteredSortColumns();
  }

  ngOnInit(): void {
    this.restoreFormValues();
    merge(
      this.form.controls.date.events,
      this.form.controls.dateFrom?.events ?? EMPTY,
      this.form.controls.dateTo?.events ?? EMPTY,
    )
      .pipe(takeUntilDestroyed(this.searchDestroyRef))
      .subscribe(() => {
        this.formSvc.updateSearchDates(this.form);
      });
    this.initPlaceFields(this.form, this.refFacade);

    //Attach validators
    addLocationValidatorsToForm(this.form, () => this.state());

    // reset submitted to false when navigating back to prevent date/duration input errors
    this.storedRecordsState.patch({ submitted: false });

    // Initialise effects
    this.setupEffects();

    this.route.queryParamMap.pipe(take(1)).subscribe((q) => {
      const flash = this.readDeleteFlash(q);
      if (!flash) {
        return;
      }

      this.handleDeleteFlash(flash);
      this.clearFlashParams();
    });

    if (this.route.snapshot.queryParamMap.get('isCloseSuccess')) {
      this.appListSignalState.patch({ listCloseDone: true });
    }

    // Refresh applications lists after navigating back
    if (this.storedRecordsVm().rows.length > 0) {
      const restoredFilters = loadQuery(this.form);
      this.appListSignalState.patch({ appliedFilters: restoredFilters });
      this.loadApplicationsLists(restoredFilters);
    }
  }

  constructor() {
    super();
    afterNextRender(() => {
      if (this.referenceDataErrorItems().length) {
        this.refFacade.refresh();
      }
    });
  }

  restoreFormValues(): void {
    this.form.patchValue(this.searchForm.state(), { emitEvent: false });
    this.formSvc.updateSearchDates(this.form);
  }

  clearSearch(): void {
    this.submittedFieldErrors.clear(this.form);
    this.searchStatus.set('');
    this.appListSignalState.patch(clearNotificationsPatch());
    this.appListSignalState.patch({ isSearch: false, appliedFilters: {} });
    this.storedRecordsState.patch({ submitted: false, rows: [] });
    this.searchForm.reset();
    this.form.reset(this.searchForm.state());

    // clear PlaceFieldsBase signal state
    this.resetPlaceSearch();
  }

  private resetPlaceSearch(): void {
    this.setCjaSearch('');
    this.patch({ filteredCja: [] });

    this.setCourthouseSearch('');
    this.patch({ filteredCourthouses: [] });
  }

  /**
   * Registers the list-search and PDF-print request effects.
   * Both effects clear their request signals and loading state on completion;
   * print failures are shown inline instead of leaving the loading UI active.
   */
  private setupEffects(): void {
    setupLoadEffect(
      {
        request: this.loadRequest,
        load: (params) =>
          this.appListsApi.getApplicationLists(params, undefined, undefined, {
            transferCache: true,
          }),
        onSuccess: (page) => {
          const content: ApplicationListGetSummaryDto[] = page.content ?? [];
          const count = page.totalElements ?? content.length;
          this.searchStatus.set(
            count === 0
              ? 'No results found.'
              : `${count} ${count === 1 ? 'result' : 'results'} found.`,
          );
          this.appListSignalState.patch({
            searchErrors: [],
            isLoading: false,
          });
          this.storedRecordsState.patch({
            submitted: true,
            totalPages: page.totalPages ?? 0,
            rows: content.map((x) => toRow(x)),
          });
          this.loadRequest.set(null); // Clears request signal
          this.disableSearchButton.set(false);
        },
        onError: (err) => {
          this.searchStatus.set('');
          const msg = getProblemText(err);
          this.appListSignalState.patch({
            isLoading: false,
            searchErrors: [{ id: 'search', text: msg }],
          });
          this.storedRecordsState.patch({
            submitted: true,
            rows: [],
            totalPages: 0,
          });
          this.loadRequest.set(null);
          this.disableSearchButton.set(false);
        },
      },
      this.envInjector,
    );

    // POST /application-lists/print
    setupLoadEffect(
      {
        request: this.printRequest,
        load: (req: BulkPrintRequest) =>
          this.appListsApi.printApplicationLists(
            {
              bulkGetApplicationListEntriesRequestDto:
                req.body.bulkGetApplicationListEntriesRequestDto,
            },
            undefined,
            undefined,
            {
              transferCache: false,
            },
          ),
        onSuccess: async (dto) => {
          const mode = this.printRequest()?.mode;
          this.printRequest.set(null);

          if (!mode) {
            this.appListSignalState.patch({ pdfLoading: false });
            return;
          }

          if (dto.length > 1) {
            this.appListSignalState.patch({ pdfLoading: false });
            return;
          }

          if (!this.hasEntries(dto[0])) {
            // We only expect 1 object here
            this.showInline(APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint);
            this.appListSignalState.patch({ pdfLoading: false });
            return;
          }

          try {
            if (mode === 'page') {
              await handlePrintPage(dto, {
                pdf: this.pdf,
                isBrowser: isPlatformBrowser(this.platformId),
                onError: (message) => this.showInline(message),
                noEntriesMessage:
                  APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
                generateErrorMessage:
                  APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateRetry,
                crestUrl: '/assets/govuk-crest.png',
              });
            }

            if (mode === 'continuous') {
              await handlePrintContinuous(dto, {
                pdf: this.pdf,
                isBrowser: isPlatformBrowser(this.platformId),
                onError: (message) => this.showInline(message),
                noEntriesMessage:
                  APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
                generateErrorMessage:
                  APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric,
                isClosed: this.listIsClosed(),
              });
            }
          } catch {
            this.appListSignalState.patch({ pdfLoading: false });
            this.showInline(
              APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric,
            );
          } finally {
            this.appListSignalState.patch({ pdfLoading: false });
          }
        },
        onError: () => {
          this.appListSignalState.patch({ pdfLoading: false });
          this.printRequest.set(null);
          this.showInline(APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric);
        },
      },
      this.envInjector,
    );
  }

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();
    this.submitAttempt.update((attempt) => attempt + 1);
    const btn = event.submitter as HTMLButtonElement | null;
    const action = btn?.value ?? 'search';

    // Reset flag
    this.appListSignalState.patch(clearNotificationsPatch());
    this.appListSignalState.patch({ isSearch: true });

    this.form.markAllAsTouched();
    this.form.updateValueAndValidity({ emitEvent: false });

    const validationErrors = buildErrorSummary(this.form, this.errorMap);
    this.submittedFieldErrors.capture(validationErrors, this.form);
    if (validationErrors.length) {
      if (
        validationErrors.some(
          (error) => error.id === 'dateFrom' || error.id === 'dateTo',
        )
      ) {
        this.searchForm.patchState({ isAdvancedSearch: true });
      }
      this.storedRecordsState.patch({ submitted: true });
      return;
    }

    if (action === 'search') {
      const filters = loadQuery(this.form);
      this.storedRecordsState.patch({ submitted: true, currentPage: 0 });
      this.appListSignalState.patch({
        isSearch: true,
        appliedFilters: filters,
      });
      this.loadApplicationsLists(filters);
    }
  }

  onPageChange(page: number): void {
    this.storedRecordsState.patch({ currentPage: page });
    this.loadApplicationsLists(this.appListState().appliedFilters);
  }

  onCjaSearchChange(value: string): void {
    this.setCjaSearch(value);

    this.form.controls.cja.setValue('');

    // refresh suggestions list
    this.onCjaInputChange();
  }

  listActionUrl(row: ApplicationListRow, action: string): string {
    const commands = ['/applications-list', row.id];
    if (action) {
      commands.push(action);
    }
    return this.router.serializeUrl(this.router.createUrlTree(commands));
  }

  async onOpenList(row: ApplicationListRow, event?: MouseEvent): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }
    const navigated = await this.router.navigate(
      ['/applications-list', row.id],
      {
        state: { row },
      },
    );
    // Only this search-result action resets scrolling, after navigation succeeds.
    if (navigated && isPlatformBrowser(this.platformId)) {
      window.scrollTo(0, 0);
    }
  }

  onPrintPage(row: ApplicationListRow): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.appListSignalState.patch(clearNotificationsPatch());

    if (!row) {
      return;
    }

    const id = row.id;
    const entriesCount = row.entries;

    if (!id || entriesCount === undefined) {
      return;
    }

    const hasEntries = entriesCount > 0;

    if (!hasEntries) {
      this.showInline(APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint);
      return;
    }

    const params: PrintApplicationListsRequestParams = {
      bulkGetApplicationListEntriesRequestDto: {
        listIds: [id],
      },
    };

    this.appListSignalState.patch(clearNotificationsPatch());
    this.appListSignalState.patch({ pdfLoading: true });
    this.printRequest.set({
      body: params,
      mode: 'page',
    });
  }

  onPrintContinuous(row: ApplicationListRow, isClosed: boolean): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.appListSignalState.patch(clearNotificationsPatch());

    if (!row) {
      return;
    }

    const id = row.id;
    const entriesCount = row.entries;

    if (!id || entriesCount === undefined) {
      return;
    }

    const hasEntries = entriesCount > 0;

    if (!hasEntries) {
      this.showInline(APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint);
      return;
    }

    this.listIsClosed.set(isClosed);

    const params: PrintApplicationListsRequestParams = {
      bulkGetApplicationListEntriesRequestDto: {
        listIds: [id],
      },
    };

    this.appListSignalState.patch(clearNotificationsPatch());
    this.appListSignalState.patch({ pdfLoading: true });
    this.printRequest.set({
      body: params,
      mode: 'continuous',
    });
  }

  onPreviewPrintContinuous(row: ApplicationListRow, event?: MouseEvent): void {
    if (!handleActionLink(event)) {
      return;
    }
    if (!isPlatformBrowser(this.platformId) || this.vm().pdfLoading) {
      return;
    }
    this.appListSignalState.patch(clearNotificationsPatch());
    if (!row?.id || !row.entries) {
      this.showInline(APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint);
      return;
    }

    const url = this.router.serializeUrl(
      this.router.createUrlTree(['/applications-list', row.id, 'preview']),
    );
    // The route loads its own data; the named window is reused across lists.
    const preview = window.open(
      url,
      'appreg-print-cont-preview',
      'popup,width=1000,height=800,resizable=yes,scrollbars=yes',
    );
    if (!preview) {
      this.showInline('Allow popups for this site to preview print cont.');
      return;
    }
    preview.focus();
  }

  async onDeleteClick(
    row: ApplicationListRow,
    event?: MouseEvent,
  ): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }
    if (!row) {
      return;
    }
    this.submitAttempt.update((attempt) => attempt + 1);

    try {
      const navigated = await this.router.navigate(
        ['/applications-list', row.id, 'delete'],
        {
          state: { listRow: row },
        },
      );

      if (!navigated) {
        throw new Error(
          'Unable to open the delete confirmation. Please refresh your page and try again.',
        );
      }
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : 'Failed to delete applications list. Please contact support for guidance.';

      this.appListSignalState.patch({
        deleteDone: false,
        deleteInvalid: true,
        errorSummary: [{ text: errMsg }],
      });
    }
  }

  onSortChange(sort: { key: string; direction: 'desc' | 'asc' }): void {
    if (this.filteredSortColumns().includes(sort.key)) {
      return;
    }

    this.appListSignalState.patch({
      sortField: {
        key: sort.key,
        direction: sort.direction,
      },
    });
    this.storedRecordsState.patch({ currentPage: 0 });
    this.loadApplicationsLists(this.appListState().appliedFilters);
  }

  private filteredSortColumns(): readonly string[] {
    const filters = this.appliedFilters();
    const disabled: string[] = [];

    if (filters.date) {
      disabled.push('date');
    }
    if (filters.time) {
      disabled.push('time');
    }
    if (filters.courtLocationCode || filters.cjaCode) {
      disabled.push('location');
    }
    if (filters.status) {
      disabled.push('status');
    }

    return disabled;
  }

  protected isOpen(row: ApplicationListRow): boolean {
    return row.status === ApplicationListStatus.OPEN;
  }

  loadApplicationsLists(
    filter: ApplicationListGetFilterDto = loadQuery(this.form),
  ): void {
    if (this.appListState().isLoading) {
      return;
    }

    this.disableSearchButton.set(true);

    this.searchForm.setState({
      ...DEFAULT_STATE,
      ...this.form.getRawValue(),
      isAdvancedSearch: this.searchForm.state().isAdvancedSearch,
    } as SearchFormValue);

    const r = this.storedRecordsState.state();

    const sortFieldKey =
      APPLICATION_LIST_SORT_MAP[this.appListState().sortField.key] ??
      this.appListState().sortField.key;
    const sortFieldDirection = this.appListState().sortField.direction;

    // Sorts are in the form of ['key,direction']
    const paramSort = [`${sortFieldKey},${sortFieldDirection}`];

    const params: GetApplicationListsRequestParams = {
      pageNumber: r.currentPage,
      pageSize: r.pageSize,
      sort: paramSort,
      filter,
    };

    this.searchStatus.set('Searching…');
    this.appListSignalState.patch({ isLoading: true });
    this.loadRequest.set(params);
  }

  toggleAdvancedSearch(): void {
    this.searchForm.patchState({
      isAdvancedSearch: !this.searchForm.state().isAdvancedSearch,
    });
  }

  /* ----------------------- Local UI helper methods ---------------------- */

  private hasEntries(x: unknown): x is { entries: unknown[] } {
    if (!x || typeof x !== 'object') {
      return false;
    }
    const entries = (x as Record<string, unknown>)['entries'];
    return Array.isArray(entries) && entries.length > 0;
  }

  private showInline(message: string): void {
    this.appListSignalState.patch({
      deleteInvalid: true,
      errorSummary: [{ text: message }],
    });
  }

  private handleDeleteFlash(flash: DeleteFlash): void {
    this.appListSignalState.patch(clearNotificationsPatch());

    if (flash.kind === 'success') {
      this.appListSignalState.patch({
        deleteDone: true,
        deleteInvalid: false,
        errorSummary: [],
      });
      return;
    }

    if (flash.kind === 'error') {
      this.appListSignalState.patch({
        deleteDone: false,
        deleteInvalid: true,
        errorSummary: statusSummary(flash.code),
      });
    }
  }

  private clearFlashParams(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { delete: null, code: null },
      replaceUrl: true,
    });
  }

  private readDeleteFlash(q: ParamMap): DeleteFlash | null {
    const del = q.get('delete');
    if (del === 'success') {
      return { kind: 'success' };
    }

    if (del === 'error') {
      const raw = q.get('code');
      const code = raw ? Number(raw) : Number.NaN;
      return { kind: 'error', code: Number.isFinite(code) ? code : 500 };
    }

    return null;
  }

  showNoResultsFound(): boolean {
    return (
      !this.vm().isLoading &&
      !this.vm().errorSummary.length &&
      this.storedRecordsVm().submitted &&
      !this.submittedFieldErrors.items().length &&
      !this.vm().searchErrors.length
    );
  }
}
