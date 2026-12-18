import { isPlatformBrowser } from '@angular/common';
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
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';

import {
  type ApplicationsState,
  clearNotificationsPatch,
  defaultApplicationsSort,
  initialApplicationsState,
  searchErrorPatch,
  searchSuccessPatch,
  startSearchPatch,
} from './util/applications.state';
import { mapToRow } from './util/table-mapper';

import { AsyncJobProgressComponent } from '@components/async-job-progress/async-job-progress.component';
import { DateInputComponent } from '@components/date-input/date-input.component';
import { ErrorSummaryComponent } from '@components/error-summary/error-summary.component';
import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { NotificationBannerComponent } from '@components/notification-banner/notification-banner.component';
import { PaginationComponent } from '@components/pagination/pagination.component';
import { SelectInputComponent } from '@components/select-input/select-input.component';
import {
  SortableTableComponent,
  TableColumn,
} from '@components/sortable-table/sortable-table.component';
import { SuggestionsComponent } from '@components/suggestions/suggestions.component';
import {
  type SuggestionsItem,
  isAppcodeSuggestionItem,
  toStandardApplicantSuggestions,
} from '@components/suggestions/suggestions.types';
import { TextInputComponent } from '@components/text-input/text-input.component';
import {
  APPLICATIONS_PREVIEW_STORAGE,
  ApplicationsColumns,
} from '@constants/applications/applications.constants';
import { APPLICATIONS_ERROR_MAP } from '@constants/applications/error-messages';
import {
  APPLICATIONS_LIST_CHOOSE_STATUS,
  APPLICATIONS_LIST_ERROR_MESSAGES,
} from '@constants/applications-list/applications-list.constants';
import { APPLICATION_TITLE_REGEX } from '@constants/regex';
import { DateTimePipe } from '@core/pipes/dateTime.pipe';
import { PdfService } from '@core/services/pdf.service';
import { Row } from '@core-types/table/row.types';
import {
  ApplicationListEntriesApi,
  ApplicationListStatus,
  ApplicationListsApi,
  BulkActionPreviewRequestDto,
  BulkActionPreviewResponseDto,
  BulkActionSelectionDto,
  BulkActionSelectionType,
  BulkActionType,
  EntryGetFilterDto,
  EntryGetSummaryDto,
  GetEntriesRequestParams,
  PrintApplicationListsRequestParams,
} from '@openapi';
import {
  ApplicationsSearchFormService,
  ApplicationsSearchFormValue,
  DEFAULT_APPLICATIONS_SEARCH_FORM,
} from '@services/applications/applications-search-form.service';
import { ApplicationsSearchStateService } from '@services/applications/applications-search-state.service';
import { buildErrorSummary } from '@services/applications-list/build-applications-list-error-summary';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { ApplicationRow } from '@shared-types/applications/applications.type';
import { BulkPrintRequest } from '@shared-types/pdf/pdf.types';
import { handleActionLink } from '@util/action-link';
import { toStatus } from '@util/application-status-helpers';
import {
  TitleSelected,
  filterAppTitles,
  titleInputChange,
} from '@util/application-title-suggestions';
import { onCreateErrorClick as onCreateErrorClickFn } from '@util/error-click';
import { getHttpStatus, getProblemText } from '@util/http-error-to-text';
import { MojButtonMenuDirective } from '@util/moj-button-menu';
import { handlePrintContinuous, handlePrintPage } from '@util/pdf-utils';
import { PlaceFieldsBase } from '@util/place-fields.base';
import { isAllMatchingSelected } from '@util/server-paginated-selection';
import { createSignalState, setupLoadEffect } from '@util/signal-state-helpers';
import { trimStringToLowerCase, trimToUndefined } from '@util/string-helpers';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';
import { withDisabledColumnSort } from '@util/table-column-sort';
import { addLocationValidatorsToForm } from '@validators/add-location-validators-to-form';
import { atLeastOneRequiredValidator } from '@validators/at-least-one-value.validator';

const APPLICATIONS_SORT_MAP: Record<string, string> = {
  date: 'date',
  applicant: 'applicantName',
  respondent: 'respondentName',
  title: 'applicationTitle',
  fee: 'feeRequired',
  resulted: 'isResulted',
  status: 'status',
};

/**
 * Applications
 * Main Component for page /applications
 *
 * Note:
 * Bulk preview endpoint contains a BE limit of 2000 max selected applications
 *
 * Functionality:
 * onSubmit():
 * - GET request to Spring API which returns applications based on given params
 * - Populates query based on fields that are  !null/!undefined/!defaultValue
 *
 * onPrintContinuous/Page():
 * - Runs bulk preview endpoint to get selected row details
 * - Runs print endpoint with entryIds + listIds
 *
 * onUpdateNotesClick():
 * - Navigates to ./update-notes/update-notes.component.ts with row context
 *
 * onResultSelectedClick():
 * - Navigates to ./applications-result-selected/applications-result-selected.component.ts with row context
 *
 * - Validation rules:
 *   - Application title is limited to 500 characters and the allowed title punctuation.
 *   - Respondent postcode is limited to 8 characters.
 */
@Component({
  selector: 'app-applications',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    SortableTableComponent,
    DateInputComponent,
    TextInputComponent,
    PaginationComponent,
    SelectInputComponent,
    SuggestionsComponent,
    ErrorSummaryComponent,
    NotificationBannerComponent,
    MojButtonMenuDirective,
    DateTimePipe,
    AsyncJobProgressComponent,
    HelpDetailsComponent,
  ],
  templateUrl: './applications.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./applications.component.scss'],
})
export class Applications extends PlaceFieldsBase implements OnInit {
  readonly searchStatus = signal('');
  private readonly envInjector = inject(EnvironmentInjector);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly previewDestroyRef = inject(DestroyRef);
  private readonly refFacade = inject(ReferenceDataFacade);
  private readonly appListEntryApi = inject(ApplicationListEntriesApi);
  private readonly appListApi = inject(ApplicationListsApi);
  private readonly pdf = inject(PdfService);
  private readonly searchForm = inject(ApplicationsSearchFormService);
  private readonly searchState = inject(ApplicationsSearchStateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly appState = createSignalState(initialApplicationsState);
  readonly vm = this.appState.vm;
  private readonly patchApp = this.appState.patch;

  readonly tableRows = computed(() => this.vm().rows.map(mapToRow));

  readonly tableSelectedIds = computed(() => {
    const vm = this.vm();

    if (!vm.isFilterSelection) {
      return vm.selectedIds;
    }

    return new Set(
      this.tableRows()
        .map((row) => row.id)
        .filter((id) => !vm.excludedEntryIds.has(id)),
    );
  });

  readonly errorMap = APPLICATIONS_ERROR_MAP;

  readonly applicationTitleSearch = signal('');
  readonly filteredApplicationTitles = computed(() => {
    return filterAppTitles(this.applicationTitleSearch(), this.refFacade);
  });

  protected readonly standardApplicantCodeSearch = signal('');
  protected readonly standardApplicantCodeSuggestions = computed(() => {
    const query = trimStringToLowerCase(this.standardApplicantCodeSearch());
    if (!query) {
      return [];
    }

    return toStandardApplicantSuggestions(
      this.refFacade.standardApplicants().map(({ code }) => code),
    ).filter(({ label }) => trimStringToLowerCase(label).includes(query));
  });

  readonly summaryItems = computed(() => {
    const { errorSummary, searchErrors } = this.vm();
    return [
      ...(errorSummary.length ? errorSummary : searchErrors),
      ...(this.refFacade.hasLoadError()
        ? [{ text: 'Failed to load reference data' }]
        : []),
      ...(this.refFacade.hasStandardApplicantLoadError()
        ? [{ text: 'Failed to load standard applicant suggestions' }]
        : []),
    ];
  });

  private readonly printRequest = signal<BulkPrintRequest | null>(null);
  private openingPreview?: Window;

  readonly submittedFieldErrors = new SubmittedFieldErrors();
  readonly submitAttempt = signal(0);

  disableSearchButton = signal(false);

  override form = new FormGroup(
    {
      date: new FormControl<string | null>(null),
      applicantOrg: new FormControl<string>(''),
      respondentOrg: new FormControl<string>(''),
      applicantSurname: new FormControl<string>(''),
      respondentSurname: new FormControl<string>(''),
      applicantName: new FormControl<string>('', {
        validators: [Validators.maxLength(300)],
      }),
      respondentName: new FormControl<string>('', {
        validators: [Validators.maxLength(300)],
      }),
      applicationTitle: new FormControl<string>('', {
        validators: [
          Validators.maxLength(500),
          Validators.pattern(APPLICATION_TITLE_REGEX),
        ],
      }),
      location: new FormControl<string>(''),
      standardApplicantCode: new FormControl<string>(''),
      respondentPostcode: new FormControl<string>('', {
        validators: [Validators.maxLength(8)],
      }),
      accountReference: new FormControl<string>(''),
      court: new FormControl<string>(''),
      cja: new FormControl<string>(''),
      status: new FormControl<string | null>(null),
    },
    {
      validators: [atLeastOneRequiredValidator()],
    },
  );

  readonly columns = computed<TableColumn[]>(() =>
    withDisabledColumnSort(ApplicationsColumns, this.filteredSortColumns()),
  );
  readonly disabledSortColumns = computed<readonly string[]>(() =>
    this.filteredSortColumns(),
  );

  private statusAwareSortField(
    filters: EntryGetFilterDto,
    sortField: ApplicationsState['sortField'],
  ): ApplicationsState['sortField'] {
    if (this.filteredSortColumns(filters).includes(sortField.key)) {
      return defaultApplicationsSort();
    }

    return sortField;
  }

  status = APPLICATIONS_LIST_CHOOSE_STATUS;

  onCreateErrorClick = onCreateErrorClickFn; // Clickable error summary hints

  get selectedCount(): number {
    const vm = this.vm();
    return vm.isFilterSelection
      ? Math.max(vm.totalEntries - vm.excludedEntryIds.size, 0)
      : vm.selectedIds.size;
  }

  get hasSelection(): boolean {
    return this.selectedCount > 0;
  }

  get canUseBulkActions(): boolean {
    return this.hasSelection && !this.vm().isSelectingAll;
  }

  ngOnInit(): void {
    this.restoreSearchState();
    this.applicationTitleSearch.set(
      this.form.controls.applicationTitle.value ?? '',
    );
    this.initPlaceFields(this.form, this.refFacade);
    this.setupEffects();

    addLocationValidatorsToForm(this.form, () => this.state());

    if (this.vm().isSearch) {
      this.loadApplications(this.vm().getFilters);
    }
  }

  constructor() {
    super();
    this.previewDestroyRef.onDestroy(() => this.openingPreview?.close());
    afterNextRender(() => this.refreshReferenceDataIfNeeded());
  }

  private refreshReferenceDataIfNeeded(): void {
    if (
      this.refFacade.hasLoadError() ||
      this.refFacade.hasStandardApplicantLoadError()
    ) {
      this.refFacade.refresh();
    }
  }

  private restoreSearchState(): void {
    const storedForm = this.searchForm.state();
    const storedState = this.searchState.state();

    this.form.reset(storedForm, { emitEvent: false });
    this.standardApplicantCodeSearch.set(storedForm.standardApplicantCode);
    this.appState.state.set({
      ...initialApplicationsState,
      isSearch: storedState.hasSearched,
      submitted: storedState.hasSearched,
      isAdvancedSearch: storedForm.isAdvancedSearch,
      currentPage: storedState.currentPage,
      pageSize: storedState.pageSize,
      sortField: this.statusAwareSortField(
        storedState.appliedFilters,
        storedState.sortField,
      ),
      getFilters: { ...storedState.appliedFilters },
      selectedIds: new Set<string>(),
      selectedRows: [],
      isFilterSelection: false,
      excludedEntryIds: new Set<string>(),
    });
  }

  /**
   * Registers the PDF-print request effect for selected applications.
   * It clears the request signal before rendering and resets loading state
   * after rendering or an API failure.
   */
  private setupEffects(): void {
    // GET /application-lists/print
    setupLoadEffect(
      {
        request: this.printRequest,
        load: (req: BulkPrintRequest) =>
          this.appListApi.printApplicationLists(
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

          try {
            if (mode === 'page') {
              await handlePrintPage(dto, {
                pdf: this.pdf,
                isBrowser: isPlatformBrowser(this.platformId),
                onError: (message) => this.patchPrintError(message),
                noEntriesMessage:
                  APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
                generateErrorMessage:
                  APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateRetry,
                crestUrl: '/assets/govuk-crest.png',
              });
              return;
            }

            if (mode === 'continuous') {
              await handlePrintContinuous(dto, {
                pdf: this.pdf,
                isBrowser: isPlatformBrowser(this.platformId),
                onError: (message) => this.patchPrintError(message),
                noEntriesMessage:
                  APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
                generateErrorMessage:
                  APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric,
                isClosed: false,
              });
            }
          } finally {
            this.appState.patch({ loading: false });
          }
        },
        onError: (err) => {
          this.printRequest.set(null);
          this.appState.patch({ loading: false });
          const errMsg = getProblemText(err);
          this.patchPrintError(errMsg);
        },
      },
      this.envInjector,
    );
  }

  onSubmit(e: SubmitEvent): void {
    e.preventDefault();
    this.submitAttempt.update((attempt) => attempt + 1);

    this.refreshReferenceDataIfNeeded();

    this.patchApp({
      ...clearNotificationsPatch(),
      submitted: true,
      isSearch: true,
    });

    this.form.markAllAsTouched();
    this.form.updateValueAndValidity({ emitEvent: false });

    const validationErrors = buildErrorSummary(this.form, this.errorMap);
    this.submittedFieldErrors.capture(validationErrors, this.form);
    this.persistFormState();

    if (validationErrors.length) {
      this.patchApp({
        searchErrors: validationErrors,
        isSelectingAll: false,
      });
      return;
    }

    const filter = this.loadQuery();

    this.patchApp({
      currentPage: 0,
      rows: [],
      sortField: defaultApplicationsSort(),
      selectedIds: new Set<string>(),
      selectedRows: [],
      allMatchingSelected: false,
      isFilterSelection: false,
      excludedEntryIds: new Set<string>(),
      isSelectingAll: false,
    });

    this.loadApplications(filter);
  }

  async onPrintContinuousClick(): Promise<void> {
    this.appState.patch({ loading: true });
    const request = await this.buildPrintRequest(
      'continuous',
      BulkActionType.PRINT_CONTINUOUS,
    );
    if (!request) {
      this.appState.patch({ loading: false });
      return;
    }

    this.printRequest.set(request);
  }

  async onPreviewPrintContinuous(): Promise<void> {
    if (
      !isPlatformBrowser(this.platformId) ||
      !this.canUseBulkActions ||
      (this.openingPreview && !this.openingPreview.closed)
    ) {
      return;
    }

    this.patchApp(clearNotificationsPatch());
    const popup = window.open(
      '',
      '_blank',
      'popup,width=1000,height=800,resizable=yes,scrollbars=yes',
    );

    if (!popup) {
      this.showActionError('Allow popups for this site to preview print cont.');
      return;
    }

    this.openingPreview = popup;
    popup.focus();

    try {
      const request = await this.buildPrintRequest(
        'continuous',
        BulkActionType.PRINT_CONTINUOUS,
        true,
      );

      if (popup.closed || this.previewDestroyRef.destroyed) {
        return;
      }

      const selection = request?.body.bulkGetApplicationListEntriesRequestDto;

      if (!selection?.listIds.length || !selection.entryIds?.length) {
        popup.close();

        if (request !== null) {
          this.showActionError(
            APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
          );
        }
        return;
      }

      const requestId = window.crypto.randomUUID();
      const url = this.router.serializeUrl(
        this.router.createUrlTree(['/applications/preview'], {
          queryParams: { requestId },
        }),
      );

      popup.sessionStorage.setItem(
        APPLICATIONS_PREVIEW_STORAGE,
        JSON.stringify({ requestId, selection }),
      );

      popup.location.replace(url);
    } catch {
      popup.close();
      this.showActionError('Unable to load preview. Please try again.');
    } finally {
      if (this.openingPreview === popup) {
        this.openingPreview = undefined;
      }
    }
  }

  async onPrintPageClick(): Promise<void> {
    this.appState.patch({ loading: true });
    const request = await this.buildPrintRequest(
      'page',
      BulkActionType.PRINT_PAGE,
    );
    if (!request) {
      this.appState.patch({ loading: false });
      return;
    }

    this.printRequest.set(request);
  }

  async onUpdateNotesClick(
    row: ApplicationRow,
    event?: MouseEvent,
  ): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }

    this.patchApp(clearNotificationsPatch());

    if (!row.applicationListId || !row.id) {
      this.showActionError('Unable to update notes for selected application');
      return;
    }

    if (!this.canUpdateNotes(row)) {
      this.showActionError(
        'Application list entry cannot be updated in its current state. The parent application list is not closed.',
      );
      return;
    }

    await this.router.navigate(this.updateNotesCommands(row), {
      state: {
        updateNotesApplication: {
          id: row.id,
          applicant: row.applicant,
          date: row.date,
          fee: row.fee,
          respondent: row.respondent,
          resulted: row.resulted,
          title: row.title,
        },
      },
    });
  }

  private showActionError(text: string): void {
    this.patchApp({
      errorSummary: [{ text }],
    });
    this.submitAttempt.update((attempt) => attempt + 1);
  }

  updateNotesCommands(row: ApplicationRow): string[] {
    return [
      '/applications-list',
      row.applicationListId,
      'update-notes',
      row.id,
    ];
  }

  updateNotesUrl(row: ApplicationRow): string {
    return this.router.serializeUrl(
      this.router.createUrlTree(this.updateNotesCommands(row)),
    );
  }

  canUpdateNotes(row: ApplicationRow): boolean {
    return (
      !!row.applicationListId &&
      !!row.id &&
      toStatus(row.status) === ApplicationListStatus.CLOSED
    );
  }

  async onResultSelectedClick(): Promise<void> {
    const preview = await this.getBulkPreviewData(
      BulkActionType.RESULT_SELECTED,
    );

    if (!preview) {
      return;
    }

    const rows = (preview?.entries ?? []).map(mapToRow);
    const eligibleCount = preview?.eligibleCount;

    // Only result status = 'open' applications
    if (eligibleCount <= 0) {
      this.showActionError('You can only result open application(s)');
      return;
    }

    const rowsToResult = rows.filter(
      (row) =>
        trimStringToLowerCase(row.status) !== 'closed' &&
        trimToUndefined(row.resulted)?.toLowerCase() !== 'yes',
    );

    if (!rowsToResult.length) {
      this.showActionError(
        'You can only result open and unresulted application(s)',
      );
      return;
    }

    // Exclude status as we can only result open applications
    const entriesToResult = rowsToResult.map((row) => ({
      id: row.id,
      listId: row.applicationListId,
      date: row.date,
      applicant: row.applicant,
      respondent: row.respondent,
      title: row.title,
    }));

    await this.router.navigate(['result-selected'], {
      relativeTo: this.route,
      state: {
        entriesToResult,
        ignoredSelected: rowsToResult.length !== rows.length,
      },
    });
  }

  private async buildPrintRequest(
    mode: BulkPrintRequest['mode'],
    action: BulkActionType,
    forPreview = false,
  ): Promise<BulkPrintRequest | null | undefined> {
    this.patchApp(clearNotificationsPatch());

    const preview = await this.getBulkPreviewData(
      action,
      undefined,
      false,
      forPreview,
    );

    if (!preview) {
      return null;
    }

    const selectedRows = (preview?.entries ?? []).map(mapToRow);
    const entryIds = preview.entryIds;

    if (!selectedRows.length || !entryIds.length) {
      return;
    }

    const selectedRowsListIds = this.getArrOfPrintListId(selectedRows);

    const params: PrintApplicationListsRequestParams = {
      bulkGetApplicationListEntriesRequestDto: {
        listIds: selectedRowsListIds,
        entryIds,
      },
    };

    return {
      body: params,
      mode,
    };
  }

  loadApplications(filterOverride?: EntryGetFilterDto): void {
    if (this.vm().isLoading) {
      return;
    }

    const apiSortKey =
      APPLICATIONS_SORT_MAP[this.vm().sortField.key] ?? this.vm().sortField.key;
    const params: GetEntriesRequestParams = {
      pageNumber: this.vm().currentPage,
      pageSize: this.vm().pageSize,
      sort: [`${apiSortKey},${this.vm().sortField.direction}`],
      filter: filterOverride ?? this.loadQuery(),
    };

    this.searchStatus.set('Searching…');
    this.patchApp({ ...startSearchPatch(), ...clearNotificationsPatch() });

    this.appListEntryApi
      .getEntries(params, undefined, undefined, { transferCache: false })
      .subscribe({
        next: (page) => {
          const rows = page?.content ?? ([] as EntryGetSummaryDto[]);
          this.patchApp({
            ...searchSuccessPatch(
              rows,
              page?.totalPages ?? 1,
              page?.totalElements ?? 0,
            ),
            getFilters: params.filter ?? {},
          });
          const count = page?.totalElements ?? rows.length;
          this.searchStatus.set(
            count === 0
              ? 'No results found.'
              : `${count} ${count === 1 ? 'result' : 'results'} found.`,
          );
          this.saveSearchState();
          this.patchApp({ isLoading: false });
        },
        error: () => {
          this.searchStatus.set('');
          this.patchApp(searchErrorPatch());
          this.patchApp({ isLoading: false });
        },
      });
  }

  onPageChange(page: number): void {
    this.patchApp({ currentPage: page });
    this.loadApplications(this.vm().getFilters); // fetch page `page`
  }

  onSortChange(sort: { key: string; direction: 'desc' | 'asc' }): void {
    if (this.filteredSortColumns().includes(sort.key)) {
      return;
    }

    this.patchApp({
      sortField: {
        key: sort.key,
        direction: sort.direction,
      },
      currentPage: 0,
    });
    this.loadApplications(this.vm().getFilters);
  }

  private filteredSortColumns(
    filters: EntryGetFilterDto = this.vm().getFilters,
  ): readonly string[] {
    const disabled: string[] = [];

    if (filters.date) {
      disabled.push('date');
    }
    if (filters.status) {
      disabled.push('status');
    }

    return disabled;
  }

  onSelectedIdsChange(selectedIds: Set<string>): void {
    const vm = this.vm();
    const excludedEntryIds = new Set(vm.excludedEntryIds);

    if (vm.isFilterSelection) {
      const visibleIds = this.tableRows().map((row) => row.id);
      for (const id of visibleIds) {
        if (!selectedIds.has(id)) {
          excludedEntryIds.add(id);
        } else {
          excludedEntryIds.delete(id);
        }
      }
    }

    this.patchApp({
      selectedIds,
      allMatchingSelected: vm.isFilterSelection
        ? excludedEntryIds.size === 0
        : isAllMatchingSelected(selectedIds, vm.totalEntries),
      excludedEntryIds,
    });
  }

  onSelectedRowsChange(rows: Row[]): void {
    const visibleIds = new Set(this.tableRows().map((row) => row.id));
    const selectedRowsFromOtherPages = this.vm().selectedRows.filter(
      (row) => !visibleIds.has(row.id),
    );

    this.patchApp({
      selectedRows: [
        ...selectedRowsFromOtherPages,
        ...(rows as ApplicationRow[]),
      ],
    });
  }

  onHeaderSelectAllChange(checked: boolean): void {
    if (checked) {
      this.appState.patch({ isSelectingAll: true });
      this.onSelectAllMatchingClick();
      return;
    }

    this.clearSelection();
  }

  clearSearch(): void {
    this.submittedFieldErrors.clear(this.form);
    this.searchStatus.set('');
    this.appState.state.set({
      ...initialApplicationsState,
      sortField: defaultApplicationsSort(),
      selectedIds: new Set<string>(),
      selectedRows: [],
      getFilters: {},
    });
    this.searchForm.reset();
    this.searchState.reset();

    this.form.reset(DEFAULT_APPLICATIONS_SEARCH_FORM);
    this.applicationTitleSearch.set('');
    this.standardApplicantCodeSearch.set('');

    this.patch({
      courthouseSearch: '',
      cjaSearch: '',
      filteredCourthouses: [],
      filteredCja: [],
    });
  }

  onApplicationTitleInputChange(value: string): void {
    titleInputChange(
      value,
      this.form.controls.applicationTitle,
      this.applicationTitleSearch,
    );
  }

  onApplicationTitleSuggestionSelected(item: SuggestionsItem): void {
    if (isAppcodeSuggestionItem(item)) {
      TitleSelected(
        item,
        this.applicationTitleSearch,
        this.form.controls.applicationTitle,
      );
    }
  }

  protected onStandardApplicantCodeSearchChange(value: string): void {
    this.standardApplicantCodeSearch.set(value);
    const control = this.form.controls.standardApplicantCode;
    control.markAsDirty();
    control.setValue(value);
  }

  // Helpers
  private loadQuery(): EntryGetFilterDto {
    const v = this.form.getRawValue();
    const filter: EntryGetFilterDto = {};

    if (v.date?.trim()) {
      filter.date = v.date.trim();
    }

    if (v.court?.trim()) {
      filter.courtCode = v.court.trim();
    }

    if (v.location?.trim()) {
      filter.otherLocationDescription = v.location.trim();
    }

    if (v.cja?.trim()) {
      filter.cjaCode = v.cja.trim();
    }

    if (v.applicantOrg?.trim()) {
      filter.applicantOrganisation = v.applicantOrg.trim();
    }

    if (v.applicantSurname?.trim()) {
      filter.applicantSurname = v.applicantSurname.trim();
    }

    if (v.respondentOrg?.trim()) {
      filter.respondentOrganisation = v.respondentOrg.trim();
    }

    if (v.respondentSurname?.trim()) {
      filter.respondentSurname = v.respondentSurname.trim();
    }

    if (v.applicantName?.trim()) {
      filter.applicantName = v.applicantName.trim();
    }

    if (v.respondentName?.trim()) {
      filter.respondentName = v.respondentName.trim();
    }

    if (v.applicationTitle?.trim()) {
      filter.applicationTitle = v.applicationTitle.trim();
    }

    if (v.respondentPostcode?.trim()) {
      filter.respondentPostcode = v.respondentPostcode.trim();
    }

    if (v.standardApplicantCode?.trim()) {
      filter.standardApplicantCode = v.standardApplicantCode.trim();
    }

    if (v.accountReference?.trim()) {
      filter.accountReference = v.accountReference.trim();
    }

    if (v.status) {
      filter.status = toStatus(v.status);
    }

    return filter;
  }

  private getArrOfPrintListId(selectedRows: ApplicationRow[]): string[] {
    if (!selectedRows.length) {
      return [];
    }

    return [
      ...new Set(
        selectedRows
          .map((row) => row.applicationListId?.trim())
          .filter((id): id is string => !!id),
      ),
    ];
  }

  private onSelectAllMatchingClick(): void {
    const visibleRows = this.tableRows();

    this.patchApp({
      ...clearNotificationsPatch(),
      isSelectingAll: false,
      isFilterSelection: true,
      excludedEntryIds: new Set<string>(),
      selectedIds: new Set(visibleRows.map((row) => row.id)),
      selectedRows: visibleRows,
      allMatchingSelected: true,
    });
  }

  onAdvancedToggle(event: Event): void {
    const section = event.target as HTMLDetailsElement;
    this.patchApp({ isAdvancedSearch: section.open });
    this.searchForm.patchState({ isAdvancedSearch: section.open });
  }

  toggleAdvancedSearch(): void {
    const isAdvancedSearch = !this.vm().isAdvancedSearch;

    this.patchApp({ isAdvancedSearch });
    this.searchForm.patchState({ isAdvancedSearch });
  }

  private saveSearchState(): void {
    this.persistFormState();
    this.searchState.setState({
      hasSearched: this.vm().isSearch,
      currentPage: this.vm().currentPage,
      pageSize: this.vm().pageSize,
      sortField: { ...this.vm().sortField },
      appliedFilters: { ...this.vm().getFilters },
    });
  }

  private persistFormState(): void {
    this.searchForm.setState(this.searchFormValue());
  }

  private searchFormValue(): ApplicationsSearchFormValue {
    const value = this.form.getRawValue();

    return {
      date: value.date ?? null,
      applicantOrg: value.applicantOrg ?? '',
      respondentOrg: value.respondentOrg ?? '',
      applicantSurname: value.applicantSurname ?? '',
      respondentSurname: value.respondentSurname ?? '',
      applicantName: value.applicantName ?? '',
      respondentName: value.respondentName ?? '',
      applicationTitle: value.applicationTitle ?? '',
      location: value.location ?? '',
      standardApplicantCode: value.standardApplicantCode ?? '',
      respondentPostcode: value.respondentPostcode ?? '',
      accountReference: value.accountReference ?? '',
      court: value.court ?? '',
      cja: value.cja ?? '',
      status: value.status ?? null,
      isAdvancedSearch: this.vm().isAdvancedSearch,
    };
  }

  private patchPrintError(message: string): void {
    this.patchApp({
      errorSummary: [{ text: message }],
    });
  }

  private clearSelection(): void {
    this.patchApp({
      selectedIds: new Set<string>(),
      selectedRows: [],
      allMatchingSelected: false,
      isFilterSelection: false,
      excludedEntryIds: new Set<string>(),
      isSelectingAll: false,
    });
  }

  private async getBulkPreviewData(
    action: BulkActionType,
    entryIds?: Set<string>,
    forceIds = false,
    forPreview = false,
  ): Promise<BulkActionPreviewResponseDto | null> {
    const vm = this.vm();
    const isFilterSelection = vm.isFilterSelection && !forceIds;

    const selectionParams: BulkActionSelectionDto = {
      selectionType: isFilterSelection
        ? BulkActionSelectionType.FILTER
        : BulkActionSelectionType.IDS,
      ...(!isFilterSelection && {
        entryIds: [...(entryIds ?? vm.selectedIds)],
      }),
      ...(isFilterSelection && {
        filter: vm.getFilters,
      }),
      ...(isFilterSelection &&
        vm.excludedEntryIds.size > 0 && {
          excludedEntryIds: [...vm.excludedEntryIds],
        }),
    };

    const params: BulkActionPreviewRequestDto = {
      action,
      selection: selectionParams,
    };

    try {
      const preview = this.appListEntryApi.bulkActionPreview({
        bulkActionPreviewRequestDto: params,
      });
      const response = await firstValueFrom(
        forPreview
          ? preview.pipe(
              timeout(60_000),
              takeUntilDestroyed(this.previewDestroyRef),
            )
          : preview,
      );
      this.patchApp({ previewRows: response });
      return response;
    } catch (err) {
      if (forPreview && this.previewDestroyRef.destroyed) {
        return null;
      }
      const code = getHttpStatus(err);
      let msg: string;

      if (code === 413) {
        msg =
          'Affected rows exceeds 2000. Please reduce the number of rows selected';
      } else {
        msg = getProblemText(err);
      }

      this.showActionError(msg);
      return null;
    }
  }
}
