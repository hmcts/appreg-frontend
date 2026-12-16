import { isPlatformBrowser } from '@angular/common';
import {
  HttpContext,
  HttpErrorResponse,
  HttpResponse,
} from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  EnvironmentInjector,
  NgZone,
  OnInit,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  BehaviorSubject,
  combineLatest,
  firstValueFrom,
  map,
  take,
} from 'rxjs';

import { statusSummary } from '../applications-list/util/delete-status';

import { ApplicationsListUpdateComponent } from './applications-list-update/applications-list-update.component';
import {
  ApplicationsListDetailState,
  DetailFormValue,
  UpdateReq,
  clearUpdateNotificationsPatch,
  initialApplicationsListDetailState,
  listDetailsReq,
  selectedRow,
  tableDataReq,
} from './util';
import { mapEntrySummaryRows } from './util/map-entry-summary-rows';

import {
  ApplicationsListDetailSearchComponent,
  ApplicationsListDetailSearchResult,
} from '@components/applications-list-detail-search/applications-list-detail-search.component';
import { toRow } from '@components/applications-list-entry-detail/util/routing-state-util';
import { buildSuggestionsFacade } from '@components/applications-list-form/facade/applications-list-form.facade';
import { AsyncJobProgressComponent } from '@components/async-job-progress/async-job-progress.component';
import { BreadcrumbsComponent } from '@components/breadcrumbs/breadcrumbs.component';
import {
  ErrorItem,
  ErrorSummaryComponent,
} from '@components/error-summary/error-summary.component';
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
  toCjaSuggestionItem,
  toCourtSuggestionItem,
} from '@components/suggestions/suggestions.types';
import {
  appListDetailColumns,
  appListDetailStatusOptions,
} from '@constants/application-list-detail-update/form-table-structure';
import {
  APPLICATIONS_LIST_ERROR_MESSAGES,
  APPLICATIONS_LIST_PREVIEW_STORAGE,
} from '@constants/applications-list/applications-list.constants';
import { IF_MATCH } from '@context/concurrency-context';
import { PdfService } from '@core/services/pdf.service';
import { Row } from '@core-types/table/row.types';
import {
  ApplicationListEntriesApi,
  ApplicationListEntryBulkActionPreviewRequestDto,
  ApplicationListEntryBulkActionSelectionDto,
  ApplicationListGetDetailDto,
  ApplicationListGetPrintDto,
  ApplicationListStatus,
  ApplicationListsApi,
  BulkActionPreviewResponseDto,
  BulkActionSelectionType,
  BulkActionType,
  CourtLocationGetSummaryDto,
  EntryPage,
  PrintApplicationListsRequestParams,
} from '@openapi';
import { ApplicationsListFormService } from '@services/applications-list/applications-list-form.service';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { BulkPrintRequest } from '@shared-types/pdf/pdf.types';
import { handleActionLink } from '@util/action-link';
import {
  focusField,
  onCreateErrorClick as onCreateErrorClickFn,
} from '@util/error-click';
import { getHttpStatus, getProblemText } from '@util/http-error-to-text';
import { MojButtonMenu, MojButtonMenuDirective } from '@util/moj-button-menu';
import {
  handlePrintContinuous as handlePrintContinuousPdf,
  handlePrintPage as handlePrintPagePdf,
} from '@util/pdf-utils';
import { PlaceFieldsBase } from '@util/place-fields.base';
import {
  ServerPaginatedSelectionPatch,
  buildPageSelectionPatch,
  isAllMatchingSelected,
} from '@util/server-paginated-selection';
import { createSignalState, setupLoadEffect } from '@util/signal-state-helpers';
import { trimToUndefined } from '@util/string-helpers';
import { withDisabledColumnSort } from '@util/table-column-sort';
import { parseTimeToDuration } from '@util/time-helpers';
import { ApplicationListRow } from '@util/types/application-list/types';
import { addLocationValidatorsToForm } from '@validators/add-location-validators-to-form';
import { closePermitted } from '@validators/applications-list-close.validator';

type ApplicationsListDetailHistoryState = {
  created?: boolean;
  createdList?: ApplicationListRow;
  closeError?: {
    status?: number;
    title?: string;
    detail?: string;
  };
  moveError?: string;
  updateFeeError?: string;
  deleteError?: string;
};

const APPLICATION_LIST_DETAIL_SORT_MAP: Record<string, string> = {
  sequenceNumber: 'sequenceNumber',
  accountNumber: 'accountReference',
  applicant: 'applicantName',
  respondent: 'respondentName',
  postCode: 'respondentPostcode',
  title: 'applicationTitle',
  feeReq: 'feeRequired',
  resulted: 'resulted',
};

/**
 * Application List Detail
 * Main Component for page /applications-list/:id
 *
 * Note:
 * Bulk preview endpoint contains a BE limit of 1050 max selected applications
 *
 * Functionality:
 * ngOnInit():
 * - Loads the Application List details and Application List Entries
 * - Initialises the update form and restores navigation state
 *
 * onSearchStarted()/onSearchResult():
 * - GET request to search and filter Application List Entries
 * - Updates server-side pagination and selection state
 *
 * onUpdateOfficialsButtonClick():
 * - Retrieves eligible entries using the Bulk Action Preview endpoint
 * - Navigates to Bulk Update Officials
 *
 * onResultButtonClick():
 * - Retrieves eligible entries using the Bulk Action Preview endpoint
 * - Navigates to Bulk Result Selected
 *
 * onUpdateFeeButtonClick():
 * - Retrieves eligible entries using the Bulk Action Preview endpoint
 * - Navigates to Bulk Update Fees
 *
 * onMoveButtonClick():
 * - Retrieves eligible entries using the Bulk Action Preview endpoint
 * - Navigates to Move Application List Entries
 *
 * onPrintContinuousClick()/onPrintPageClick():
 * - Retrieves eligible entries using the Bulk Action Preview endpoint
 * - Generates Continuous or Page print PDFs
 *
 * openUpdate():
 * - Navigates to the selected Application List Entry
 *
 * onUndoClick():
 * - Navigates to undo application list creation page
 *
 * onDeleteButtonClick()
 * - Navigates to delete an application list entry
 */
@Component({
  selector: 'app-application-detail',
  standalone: true,
  imports: [
    PaginationComponent,
    BreadcrumbsComponent,
    ErrorSummaryComponent,
    SuccessBannerComponent,
    PageHeaderComponent,
    ApplicationsListUpdateComponent,
    SortableTableComponent,
    PaginationComponent,
    MojButtonMenuDirective,
    ApplicationsListDetailSearchComponent,
    AsyncJobProgressComponent,
    HelpDetailsComponent,
    NotificationBannerComponent,
  ],
  templateUrl: './applications-list-detail.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./applications-list-detail.component.scss'],
})
export class ApplicationsListDetail extends PlaceFieldsBase implements OnInit {
  private readonly envInjector = inject(EnvironmentInjector);
  private readonly appListFormService = inject(ApplicationsListFormService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly previewDestroyRef = inject(DestroyRef);
  private readonly refField = inject(ReferenceDataFacade);
  readonly currentCourtLocations = this.refField.courtLocations;
  readonly courtLocationsLoaded = this.refField.courtLocationsLoaded;
  private readonly appListApi = inject(ApplicationListsApi);
  private readonly pdf = inject(PdfService);
  private readonly appListEntriesApi = inject(ApplicationListEntriesApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly ngZone = inject(NgZone);
  private readonly menus = inject(MojButtonMenu);

  // Only the court already persisted on this list may supplement current choices.
  private readonly retainedCourt$ =
    new BehaviorSubject<CourtLocationGetSummaryDto | null>(null);
  private selectedCourt: CourtLocationGetSummaryDto | null = null;
  originalCourtId: number | undefined;
  readonly selectedCourtId = (): number | undefined =>
    this.selectedCourt?.courtId;

  id!: string;
  listRow: ApplicationListRow | undefined = undefined;
  originalListDetail: Readonly<DetailFormValue> | null = null;
  etag: string | null = null;
  entryCount: number = 0;

  bulkUploadJobId = signal('');
  bulkUploadFeeUpdateAvailable = signal(false);
  bulkUploadedEntryIds: string[] | undefined = [];

  private readonly detailSignalState =
    createSignalState<ApplicationsListDetailState>(
      initialApplicationsListDetailState,
    );

  readonly vm = this.detailSignalState.vm;
  // Keep the close-error ID in state for inline errors, not as a navigation target.
  readonly summaryItems = computed(() => [
    ...this.vm().errorSummary.map((item) =>
      item.id === 'status-close' ? { text: item.text } : item,
    ),
    ...this.referenceDataErrorItems(),
  ]);

  private readonly tableDataRequest = signal<tableDataReq | null>(null);
  private readonly listDetailRequest = signal<listDetailsReq | null>(null);
  private readonly updateRequest = signal<UpdateReq | null>(null);
  readonly updatePending = computed(() => this.updateRequest() !== null);
  private readonly printRequest = signal<BulkPrintRequest | null>(null);
  private openingPreview?: { popup: Window };

  private readonly loadFailed = signal(false);
  readonly listStatus = signal<ApplicationListStatus | undefined>(undefined);
  readonly canModifyList = computed(
    () =>
      this.listStatus() === ApplicationListStatus.OPEN && !this.loadFailed(),
  );
  readonly submitAttempt = signal(0);
  private selectAllRequestVersion = 0;

  override form = this.appListFormService.createUpdateForm();

  statusOptions = appListDetailStatusOptions;
  private readonly appliedFilters = computed(() => this.vm().getFilters);

  private readonly columnsState = computed(() =>
    withDisabledColumnSort(appListDetailColumns, this.disabledSortColumns()),
  );

  get columns(): TableColumn[] {
    return this.columnsState();
  }
  readonly disabledSortColumns = computed<readonly string[]>(() => {
    const disabled: string[] = [];
    if (this.hasSequenceNumberFilter()) {
      disabled.push('sequenceNumber');
    }
    if (this.hasFeeRequiredFilter()) {
      disabled.push('feeReq');
    }
    return disabled;
  });

  suggestionsFacade = buildSuggestionsFacade(this);

  // set/reset local vars
  override onCourthouseInputChange(): void {
    this.selectedCourt = null;
    super.onCourthouseInputChange();
  }

  override selectCourthouse(c: CourtLocationGetSummaryDto): void {
    this.selectedCourt = c;
    super.selectCourthouse(c);
  }

  protected override findCourtForDisplay(
    items: CourtLocationGetSummaryDto[],
    code: string,
  ): CourtLocationGetSummaryDto | undefined {
    return this.selectedCourt?.locationCode === code
      ? this.selectedCourt
      : super.findCourtForDisplay(items, code);
  }

  onCreateErrorClick = onCreateErrorClickFn; // Clickable error summary hints
  focusField = focusField;

  readonly tableRows = computed(() => this.vm().rows);

  readonly tableSelectedIds = computed(() => {
    const vm = this.vm();

    if (!vm.isFilterSelection) {
      return vm.selectedIds;
    }

    return new Set(
      this.tableRows()
        .map((row) => row['id'])
        .filter(
          (id): id is string =>
            typeof id === 'string' && !vm.excludedEntryIds.has(id),
        ),
    );
  });

  ngOnInit(): void {
    this.initPlaceFields(this.form, {
      cja$: this.refField.cja$,
      courtLocations$: combineLatest([
        this.refField.courtLocations$,
        this.retainedCourt$,
      ]).pipe(
        map(([courts, retained]) =>
          retained
            ? [
                retained,
                ...courts.filter((court) => court.courtId !== retained.courtId),
              ]
            : courts,
        ),
      ),
    });
    this.detailSignalState.patch(clearUpdateNotificationsPatch());
    this.setSuccessBanner();
    this.setCloseErrorFromNavigation();
    this.setMoveErrorFromNavigation();
    this.setUpdateFeeErrorFromNavigation();
    this.setDeleteErrorFromNavigation();

    //Attach validators
    addLocationValidatorsToForm(
      this.form,
      () => this.state(),
      () =>
        this.originalCourtId === undefined
          ? this.originalListDetail?.court
          : undefined,
    );
    this.form.addValidators([closePermitted()]);

    this.setupEffects();

    const st = isPlatformBrowser(this.platformId)
      ? (history.state as { row?: ApplicationListRow })?.row
      : undefined;

    this.id = st?.id ?? this.route.snapshot.paramMap.get('id') ?? '';
    this.entryCount = st?.entriesCount ?? 0;

    if (this.vm().bulkUploadDone) {
      void this.setBulkUploadFeeUpdateAvailability();
    }

    if (isPlatformBrowser(this.platformId)) {
      this.loadApplicationsLists();
    }

    this.route.queryParamMap.pipe(take(1)).subscribe((q) => {
      const flash = q.get('delete');
      if (!flash) {
        return;
      }

      if (flash === 'error') {
        const raw = q.get('code');
        const code = raw ? Number(raw) : Number.NaN;
        this.detailSignalState.patch({
          errorHint: 'There is a problem',
          errorSummary: statusSummary(Number.isFinite(code) ? code : 500),
          preserveErrorSummaryOnLoad: true,
        });

        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { delete: null, code: null },
          replaceUrl: true,
        });
      }
    });
  }

  constructor() {
    super();
    this.previewDestroyRef.onDestroy(() => this.openingPreview?.popup.close());
    afterNextRender(() => {
      if (this.referenceDataErrorItems().length) {
        this.refField.refresh();
      }
    });
  }

  onTabSelected(tab: string): void {
    if (tab !== 'applications') {
      return;
    }

    const vm = this.vm();

    if (vm.errorSummary.length > 0 || vm.updateInvalid) {
      this.resetErrorSummary();
    } else if (vm.updateDone || vm.updateOfficialsDone) {
      this.resetSuccessBanner();
    }
  }

  private resetErrorSummary(): void {
    this.detailSignalState.patch({
      errorSummary: [],
      errorHint: '',
      preserveErrorSummaryOnLoad: false,
      updateInvalid: false,
    });
  }

  private resetSuccessBanner(): void {
    this.detailSignalState.patch({
      updateDone: false,
      updateOfficialsDone: false,
      createDone: false,
      updateFeesDone: false,
      moveDone: false,
      bulkUploadDone: false,
    });
  }

  /**
   * Restores one-time success banners from route parameters and navigation state.
   * Bulk-upload details are read only in the browser. Consumed query parameters
   * are then removed with a replacement navigation to avoid stale banners.
   */
  setSuccessBanner(): void {
    if (this.route.snapshot.queryParamMap.get('listCreated') === 'true') {
      this.vm().createDone = true;
    }

    if (
      this.route.snapshot.queryParamMap.get('moveEntriesSuccessful') === 'true'
    ) {
      this.vm().moveDone = true;
    }

    if (
      this.route.snapshot.queryParamMap.get('updateOfficialsSuccessful') ===
      'true'
    ) {
      this.vm().updateOfficialsDone = true;
    }

    if (
      this.route.snapshot.queryParamMap.get('bulkFeeUpdateSuccessful') ===
      'true'
    ) {
      this.vm().updateFeesDone = true;
    }

    if (this.route.snapshot.queryParamMap.get('deleteSuccess') === 'true') {
      this.vm().deleteDone = true;
    }

    if (this.route.snapshot.queryParamMap.get('bulkUploadSuccess') === 'true') {
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      const uploadState = history.state as {
        msg: string;
        jobId: string;
        totalFeeValue?: unknown;
      };

      if (!uploadState.msg || !uploadState.jobId) {
        return;
      }

      this.vm().bulkUploadDone = true;
      const returnedJobId = uploadState.jobId;
      this.bulkUploadJobId.set(returnedJobId);

      const total = uploadState.totalFeeValue;
      const totalFees =
        typeof total === 'number' && Number.isFinite(total)
          ? `\nTotal fees for uploaded applications: ${new Intl.NumberFormat(
              'en-GB',
              {
                style: 'currency',
                currency: 'GBP',
              },
            ).format(total)}\n`
          : '';
      this.vm().bulkUploadBannerText = `${uploadState.msg}${totalFees}`;
    }

    // Ensure stale banners are cleared on refresh/revisit
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        listCreated: null,
        moveEntriesSuccessful: null,
        updateOfficialsSuccessful: null,
        bulkFeeUpdateSuccessful: null,
        bulkUploadSuccess: null,
        deleteSuccess: null,
      },
      queryParamsHandling: 'merge',
      preserveFragment: true,
      replaceUrl: true,
    });
  }

  private setCloseErrorFromNavigation(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const isCloseError =
      this.route.snapshot.queryParamMap.get('close') === 'error';
    const code = Number(this.route.snapshot.queryParamMap.get('code'));
    const closeState = history.state as ApplicationsListDetailHistoryState;
    const closeError = closeState.closeError;

    if (!isCloseError || !code || !closeError) {
      return;
    }

    const text = closeError.detail?.trim() || closeError.title?.trim();
    if (!text) {
      return;
    }

    this.detailSignalState.patch({
      updateInvalid: true,
      errorHint: 'There is a problem',
      errorSummary: [{ id: 'status-close', href: '#status', text }],
      preserveErrorSummaryOnLoad: true,
    });
  }

  private setMoveErrorFromNavigation(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const isMoveError =
      this.route.snapshot.queryParamMap.get('move') === 'error';
    const moveState = history.state as ApplicationsListDetailHistoryState;
    const moveError = moveState.moveError;

    if (!isMoveError || !moveError) {
      return;
    }

    if (!moveError) {
      return;
    }

    this.detailSignalState.patch({
      updateInvalid: true,
      errorHint: 'There is a problem',
      errorSummary: [{ id: '', href: '', text: moveError }],
      preserveErrorSummaryOnLoad: true,
    });
  }

  private setUpdateFeeErrorFromNavigation(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const isFeeError =
      this.route.snapshot.queryParamMap.get('updateFee') === 'error';
    const feeState = history.state as ApplicationsListDetailHistoryState;
    const feeError = feeState.updateFeeError;

    if (!isFeeError || !feeError) {
      return;
    }

    if (!feeError) {
      return;
    }

    this.detailSignalState.patch({
      updateInvalid: true,
      errorHint: 'There is a problem',
      errorSummary: [{ id: '', href: '', text: feeError }],
      preserveErrorSummaryOnLoad: true,
      updateFeesDone: false,
    });
  }

  private setDeleteErrorFromNavigation(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const isDeleteError =
      this.route.snapshot.queryParamMap.get('deleteSuccess') === 'false';
    const deleteState = history.state as ApplicationsListDetailHistoryState;
    const deleteError = deleteState.deleteError;

    if (!isDeleteError || !deleteError) {
      return;
    }

    this.detailSignalState.patch({
      updateInvalid: true,
      errorHint: 'There is a problem',
      errorSummary: [{ id: '', href: '', text: deleteError }],
      preserveErrorSummaryOnLoad: true,
      deleteDone: false,
    });
  }

  /**
   * Registers list, entry, update, and print effects for this detail page.
   * Responses synchronize the form, selection, ETag, and loading state; failed
   * requests clear stale rows or expose actionable errors before the trigger
   * signal is reset.
   */
  private setupEffects(): void {
    // GET /application-lists/{listId} for list details info
    setupLoadEffect(
      {
        request: this.listDetailRequest,
        load: (req: listDetailsReq) =>
          this.appListApi.getApplicationList(
            {
              listId: req.id,
              pageNumber: req.pageNumber,
              pageSize: req.pageSize,
            },
            'response',
            false,
            { transferCache: false },
          ),

        onSuccess: (res: HttpResponse<ApplicationListGetDetailDto>) => {
          const dto = res.body;
          if (!dto) {
            this.loadFailed.set(true);
            this.form.disable({ emitEvent: false });
            this.detailSignalState.patch({
              isLoading: false,
              updateInvalid: true,
              errorHint: 'No data returned from server.',
              errorSummary: [{ text: 'No data returned from server.' }],
              rows: [],
              totalPages: 0,
              totalEntries: 0,
              selectedIds: new Set<string>(),
              selectedRows: [],
              allMatchingSelected: false,
            });
            this.listDetailRequest.set(null);
            return;
          }

          this.etag = res.headers.get('ETag') ?? this.etag;

          const vm = this.vm();

          if (!vm.hasPrefilledFromApi || dto.status !== this.listStatus()) {
            this.prefillFromApi(dto);
            this.detailSignalState.patch({ hasPrefilledFromApi: true });
          } else {
            this.listStatus.set(dto.status);
            this.syncFormPermissions();
          }

          this.patchLoadSuccessState({});

          this.listDetailRequest.set(null);

          if (isPlatformBrowser(this.platformId)) {
            this.ngZone.runOutsideAngular(() => {
              requestAnimationFrame(() => {
                const root =
                  document.getElementById('sortable-table') ?? document;
                void this.menus.initAll(root);
              });
            });
          }
        },
        onError: (err: unknown) => {
          this.loadFailed.set(true);

          this.detailSignalState.patch({
            isLoading: false,
            updateInvalid: true,
            errorHint: getProblemText(err),
            errorSummary: [{ text: getProblemText(err) }],
            rows: [],
            totalPages: 0,
            totalEntries: 0,
            selectedIds: new Set<string>(),
            selectedRows: [],
            allMatchingSelected: false,
          });
          this.listDetailRequest.set(null);
        },
      },
      this.envInjector,
    );

    // GET /application-lists/{listId}/entries for table data, with pagination
    setupLoadEffect(
      {
        request: this.tableDataRequest,
        load: (req: tableDataReq) =>
          this.appListEntriesApi.getApplicationListEntries(
            {
              listId: req.id,
              pageNumber: req.pageNumber,
              pageSize: req.pageSize,
              sort: req.sort,
              filter: req.filter,
            },
            'response',
            false,
            { transferCache: false },
          ),

        onSuccess: (res: HttpResponse<EntryPage>) => {
          const dto = res.body;
          if (!dto) {
            this.detailSignalState.patch({
              isLoading: false,
              updateInvalid: true,
              errorHint: 'No data returned from server.',
              errorSummary: [{ text: 'No data returned from server.' }],
              rows: [],
              totalPages: 0,
              totalEntries: 0,
              selectedIds: new Set<string>(),
              selectedRows: [],
              allMatchingSelected: false,
            });
            this.tableDataRequest.set(null);
            return;
          }

          const rows = mapEntrySummaryRows(dto.content);

          const total = dto.totalElements ?? rows.length;
          const pageSize = this.vm().pageSize;
          const totalPages = total > pageSize ? Math.ceil(total / pageSize) : 0;

          this.patchLoadSuccessState(
            buildPageSelectionPatch({
              rows,
              totalPages,
              totalEntries: total,
              currentSelectedIds: this.vm().selectedIds,
            }),
          );

          this.tableDataRequest.set(null);
        },

        onError: (err: unknown) => {
          this.loadFailed.set(true);

          // append to existing errors if we already have data, otherwise replace (e.g. on first load)
          this.detailSignalState.patch({
            isLoading: false,
            updateInvalid: true,
            errorHint: getProblemText(err),
            errorSummary: [{ text: getProblemText(err) }],
            rows: [],
            totalPages: 0,
            totalEntries: 0,
            selectedIds: new Set<string>(),
            selectedRows: [],
            allMatchingSelected: false,
          });
          this.tableDataRequest.set(null);
        },
      },
      this.envInjector,
    );

    // PUT /application-lists/{listId}/entries/{entryId}
    setupLoadEffect(
      {
        request: this.updateRequest,
        load: (req: UpdateReq) => {
          const context = new HttpContext().set(IF_MATCH, req.etag ?? null);
          return this.appListApi.updateApplicationList(
            { listId: req.id, applicationListUpdateDto: req.payload },
            'response',
            false,
            { context },
          );
        },
        onSuccess: (res: HttpResponse<ApplicationListGetDetailDto>) => {
          this.etag = res.headers.get('ETag') ?? this.etag;
          this.detailSignalState.patch({
            updateDone: true,
            updateInvalid: false,
            errorHint: '',
            errorSummary: [],
          });
          this.updateRequest.set(null);

          const newDetails = res.body;

          if (newDetails) {
            this.prefillFromApi(newDetails);
          } else {
            this.syncFormAndOriginalListDetail(
              this.form.getRawValue(),
              this.selectedCourt?.name,
              this.selectedCourt?.courtId,
            );
          }
        },
        onError: (err: unknown) => {
          const httpErr = err instanceof HttpErrorResponse ? err : undefined;

          this.detailSignalState.patch({
            updateInvalid: true,
            errorHint: 'There is a problem',
            errorSummary: httpErr
              ? this.mapUpdateHttpError(httpErr)
              : [{ text: getProblemText(err) }],
          });

          this.updateRequest.set(null);
        },
      },
      this.envInjector,
    );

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

          if (!mode) {
            this.detailSignalState.patch({ pdfLoading: false });
            return;
          }

          try {
            if (!dto?.length) {
              this.detailSignalState.patch({
                errorSummary: [
                  {
                    text: APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
                  },
                ],
                pdfLoading: false,
              });
              return;
            }

            if (mode === 'page') {
              await this.handlePrintPage(dto);
              return;
            }

            await this.handlePrintContinuous(dto);
          } finally {
            this.detailSignalState.patch({ pdfLoading: false });
          }
        },
        onError: (err) => {
          this.printRequest.set(null);
          this.detailSignalState.patch({ pdfLoading: false });
          const errMsg = getProblemText(err);
          this.detailSignalState.patch({
            errorSummary: [
              {
                text: errMsg,
              },
            ],
            pdfLoading: false,
          });
        },
      },
      this.envInjector,
    );
  }

  get noEntries(): boolean {
    const vm = this.vm();
    return !vm.isLoading && !vm.updateInvalid && (vm.rows?.length ?? 0) === 0;
  }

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

  loadListDetailsInfo(): void {
    if (!this.id) {
      return;
    }

    this.loadFailed.set(false);
    this.detailSignalState.patch({ isLoading: true });
    const vm = this.vm();
    const apiSortKey =
      APPLICATION_LIST_DETAIL_SORT_MAP[vm.sortField.key] ?? vm.sortField.key;
    const paramSort = [`${apiSortKey},${vm.sortField.direction}`];

    // replace with table details req
    this.listDetailRequest.set({
      id: this.id,
      pageNumber: vm.currentPage,
      pageSize: vm.pageSize,
    });

    this.tableDataRequest.set({
      id: this.id,
      pageNumber: vm.currentPage,
      pageSize: vm.pageSize,
      sort: paramSort,
      filter: vm.getFilters,
    });
  }

  loadApplicationsLists(): void {
    this.loadListDetailsInfo();
  }

  onSelectedIdsChange(ids: Set<string>): void {
    const vm = this.vm();
    const selectedIds = new Set(ids);
    const excludedEntryIds = new Set(vm.excludedEntryIds);

    if (vm.isFilterSelection) {
      const visibleIds = this.tableRows().map((row) => row['id']) as string[];
      for (const id of visibleIds) {
        if (!selectedIds.has(id)) {
          excludedEntryIds.add(id);
        } else {
          excludedEntryIds.delete(id);
        }
      }
    }

    this.detailSignalState.patch({
      selectedIds,
      allMatchingSelected: vm.isFilterSelection
        ? excludedEntryIds.size === 0
        : isAllMatchingSelected(selectedIds, vm.totalEntries),
      excludedEntryIds,
    });
  }

  onSelectedRowsChange(rows: Row[]): void {
    this.detailSignalState.patch({ selectedRows: rows });
  }

  onHeaderSelectAllChange(checked: boolean): void {
    if (checked) {
      this.onSelectAllMatchingClick();
      return;
    }

    this.clearSelection();
  }

  onSelectAllMatchingClick(): void {
    if (!this.id) {
      this.detailSignalState.patch({ isSelectingAll: false });
      return;
    }

    const visibleRows = this.tableRows();
    const selectedIds = new Set(
      visibleRows.map((row) => row['id']),
    ) as Set<string>;

    this.detailSignalState.patch({
      isSelectingAll: false,
      selectedIds,
      selectedRows: visibleRows,
      allMatchingSelected: true,
      errorSummary: [],
      errorHint: '',
      isFilterSelection: true,
      excludedEntryIds: new Set<string>(),
    });
  }

  clearSelection(): void {
    this.invalidateSelectAllRequest();
    this.detailSignalState.patch({
      selectedIds: new Set<string>(),
      selectedRows: [],
      isSelectingAll: false,
      allMatchingSelected: false,
      isFilterSelection: false,
      excludedEntryIds: new Set<string>(),
    });
  }

  bulkActionUrl(action: string): string {
    return this.router.serializeUrl(
      this.router.createUrlTree(['/applications-list', this.id, action]),
    );
  }

  async onUpdateOfficialsButtonClick(event?: MouseEvent): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }

    if (!this.canModifyList()) {
      return;
    }
    const preview = await this.getBulkPreview(BulkActionType.UPDATE_OFFICIALS);

    if (!preview) {
      return;
    }

    const rows = mapEntrySummaryRows(preview.entries);

    // clear any prior messages
    this.detailSignalState.patch({ errorSummary: [], errorHint: '' });

    const updateOfficialsApplications = rows.map((r) => ({
      id: r.id,
      sequenceNumber: r.sequenceNumber,
      applicant: r.applicant,
      respondent: r.respondent,
      title: r.title,
    }));

    await this.router.navigate(['update-officials'], {
      relativeTo: this.route,
      state: {
        updateOfficialsApplications,
      },
    });
  }

  async onResultButtonClick(event?: MouseEvent): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }

    if (!this.canModifyList()) {
      return;
    }
    const preview = await this.getBulkPreview(BulkActionType.RESULT_SELECTED);

    if (!preview) {
      return;
    }

    // clear any prior messages
    this.detailSignalState.patch({ errorSummary: [], errorHint: '' });

    if (!preview.entries.length) {
      this.detailSignalState.patch({
        errorSummary: [
          {
            text: 'No rows have been selected. If you believe this is in error, contact support',
          },
        ],
      });
      return;
    }

    const eligibleCount = preview.eligibleCount;
    const entriesToResult = preview.entries.filter(
      (entry) => !entry.isResulted,
    );

    if (eligibleCount === 0 || !entriesToResult.length) {
      this.detailSignalState.patch({
        errorSummary: [
          {
            text: 'Cannot result application(s) that have already been resulted',
          },
        ],
      });
      return;
    }

    const resultingApplications = mapEntrySummaryRows(entriesToResult).map(
      (r) => ({
        id: r.id,
        sequenceNumber: r.sequenceNumber,
        applicant: r.applicant,
        respondent: r.respondent,
        title: r.title,
      }),
    );

    await this.router.navigate(['result-selected'], {
      relativeTo: this.route,
      state: {
        removedApplicationsWarning:
          entriesToResult.length !== preview.entries.length,
        resultingApplications,
      },
    });
  }

  async onUpdateFeeButtonClick(event?: MouseEvent): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }

    if (!this.canModifyList()) {
      return;
    }
    const preview = await this.getBulkPreview(
      BulkActionType.UPDATE_FEE_DETAILS,
    );

    if (!preview) {
      return;
    }

    // clear any prior messages
    this.detailSignalState.patch(clearUpdateNotificationsPatch());

    const rows = mapEntrySummaryRows(preview.entries);

    if (!rows.length) {
      this.detailSignalState.patch({
        errorSummary: [
          {
            text: 'No rows have been selected. If you believe this is in error, contact support',
          },
        ],
      });
      return;
    }

    const eligibleCount = preview?.eligibleCount;
    const ineligibleCount = preview?.ineligibleCount;
    const rowsToUpdate = rows.filter((row) => row.feeReq === 'Yes');

    if (eligibleCount === 0 || !rowsToUpdate.length) {
      this.detailSignalState.patch({
        errorSummary: [
          {
            text: 'Cannot update application(s) that do not require a fee',
          },
        ],
      });
      return;
    }

    const entriesToUpdateFee = rowsToUpdate.map((r) => ({
      id: r.id,
      applicant: r.applicant,
      respondent: r.respondent,
      title: r.title,
      feeRequired: r.feeReq,
      resulted: r.resulted,
    }));

    await this.router.navigate(['bulk-update-fee'], {
      relativeTo: this.route,
      state: {
        removedApplicationsWarning: ineligibleCount !== 0,
        entriesToUpdateFee,
      },
    });
  }

  async onMoveButtonClick(event?: MouseEvent): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }

    if (!this.canModifyList()) {
      return;
    }
    const preview = await this.getBulkPreview(BulkActionType.MOVE_ENTRIES);

    if (!preview) {
      return;
    }

    const rows = mapEntrySummaryRows(preview.entries);

    this.detailSignalState.patch(clearUpdateNotificationsPatch());

    const entriesToMove = rows.map((r) => ({
      id: r.id,
      applicant: r.applicant,
      respondent: r.respondent,
      title: r.title,
      feeRequired: r.feeReq,
      resulted: r.resulted,
    }));

    await this.router.navigate(['move'], {
      relativeTo: this.route,
      state: {
        entriesToMove,
      },
    });
  }

  async onBulkUploadBannerClick(): Promise<void> {
    if (!this.canModifyList()) {
      return;
    }
    if (!this.bulkUploadedEntryIds?.length) {
      await this.bulkImportGetIds(this.bulkUploadJobId());
    }

    if (!this.bulkUploadedEntryIds?.length) {
      this.detailSignalState.patch({
        errorSummary: [
          { text: 'Failed to get new bulk uploaded applications' },
        ],
      });
      return;
    }

    // Set selected Ids as bulkUploadedEntryIds and then let existing function handle the rest
    this.detailSignalState.patch({
      selectedIds: new Set(this.bulkUploadedEntryIds),
      isFilterSelection: false,
      excludedEntryIds: new Set<string>(),
    });

    void this.onUpdateFeeButtonClick();
  }

  async onPrintContinuousClick(): Promise<void> {
    // clear any prior messages
    this.detailSignalState.patch(clearUpdateNotificationsPatch());

    if (!this.id) {
      return;
    }

    const preview = await this.getBulkPreview(BulkActionType.PRINT_CONTINUOUS);

    if (!preview) {
      return;
    }

    const entryIds = preview.entryIds;

    const params: PrintApplicationListsRequestParams = {
      bulkGetApplicationListEntriesRequestDto: {
        listIds: [this.id],
        ...(entryIds.length !== 0 && {
          entryIds: [...new Set(entryIds)], // Omitting this returns all entries
        }),
      },
    };
    this.detailSignalState.patch({ pdfLoading: true });
    this.printRequest.set({
      body: params,
      mode: 'continuous',
    });
  }

  private previewPrintUrl(listId: string, requestId: string): string {
    return this.router.serializeUrl(
      this.router.createUrlTree(['/applications-list', listId, 'preview'], {
        queryParams: { requestId },
      }),
    );
  }

  async onPreviewPrintContinuous(): Promise<void> {
    const listId = this.id;

    if (
      !isPlatformBrowser(this.platformId) ||
      !listId ||
      !this.canUseBulkActions ||
      this.vm().pdfLoading
    ) {
      return;
    }

    this.detailSignalState.patch(clearUpdateNotificationsPatch());
    const pendingPopup = this.openingPreview?.popup;
    const popup =
      pendingPopup && !pendingPopup.closed
        ? pendingPopup
        : window.open(
            '',
            '_blank',
            'popup,width=1000,height=800,resizable=yes,scrollbars=yes',
          );

    if (!popup) {
      this.patchPrintError('Allow popups for this site to preview print cont.');
      return;
    }

    const pendingPreview = { popup };
    this.openingPreview = pendingPreview;

    // Current requests take precedent
    const isCurrent = (): boolean =>
      this.openingPreview === pendingPreview &&
      !popup.closed &&
      !this.previewDestroyRef.destroyed;

    popup.focus();

    try {
      const preview = await this.getBulkPreview(
        BulkActionType.PRINT_CONTINUOUS,
        undefined,
        false,
        true,
        isCurrent,
      );

      if (!isCurrent()) {
        return;
      }

      if (this.id !== listId || !preview) {
        popup.close();
        return;
      }

      const entryIds = [...new Set(preview.entryIds)];

      if (!entryIds.length) {
        popup.close();
        this.patchPrintError(APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint);
        return;
      }

      const requestId = window.crypto.randomUUID();
      popup.sessionStorage.setItem(
        APPLICATIONS_LIST_PREVIEW_STORAGE,
        JSON.stringify({ requestId, listId, entryIds }),
      );
      popup.location.replace(this.previewPrintUrl(listId, requestId));
    } catch {
      if (isCurrent()) {
        popup.close();
        this.patchPrintError('Unable to load preview. Please try again.');
      }
    } finally {
      if (this.openingPreview === pendingPreview) {
        this.openingPreview = undefined;
      }
    }
  }

  async onPrintPageClick(): Promise<void> {
    // clear any prior messages
    this.detailSignalState.patch(clearUpdateNotificationsPatch());
    if (!this.id) {
      return;
    }

    const preview = await this.getBulkPreview(BulkActionType.PRINT_PAGE);

    if (!preview) {
      return;
    }

    const entryIds = preview.entryIds;

    const params: PrintApplicationListsRequestParams = {
      bulkGetApplicationListEntriesRequestDto: {
        listIds: [this.id],
        ...(entryIds.length !== 0 && {
          entryIds: [...new Set(entryIds)], // Omitting this returns all entries
        }),
      },
    };
    this.detailSignalState.patch({ pdfLoading: true });
    this.printRequest.set({
      body: params,
      mode: 'page',
    });
  }

  readonly patchStateFn = (
    patch: Partial<ApplicationsListDetailState>,
  ): void => {
    this.detailSignalState.patch(patch);
  };

  readonly incrementSubmitAttemptFn = (): void => {
    this.submitAttempt.update((attempt) => attempt + 1);
  };

  readonly setUpdateRequestFn = (req: UpdateReq | null): void => {
    if (!req || this.canModifyList()) {
      this.updateRequest.set(req);
    }
  };

  private mapUpdateHttpError(err: HttpErrorResponse): ErrorItem[] {
    switch (err.status) {
      case 412:
        return [{ text: 'Resource changed. Reload and try again.' }];

      case 404:
        return [{ id: 'court', text: getProblemText(err) }];

      default:
        return [{ text: getProblemText(err) }];
    }
  }

  onPageChange(page: number): void {
    this.detailSignalState.patch({
      currentPage: page,
      selectedRows: [],
    });
    this.loadListDetailsInfo();
  }

  onSortChange(sort: { key: string; direction: 'desc' | 'asc' }): void {
    if (this.isFilteredSort(sort.key)) {
      return;
    }

    this.detailSignalState.patch({
      sortField: {
        key: sort.key,
        direction: sort.direction,
      },
      currentPage: 0,
    });

    this.loadListDetailsInfo();
  }

  onSearchStarted(
    filters: ApplicationsListDetailSearchResult['reqFilter'],
  ): void {
    this.submitAttempt.update((attempt) => attempt + 1);
    this.invalidateSelectAllRequest();
    const currentSort = this.detailSignalState.state().sortField;
    this.detailSignalState.patch({
      currentPage: 0,
      getFilters: filters,
      sortField: this.isFilteredSort(currentSort.key, filters)
        ? initialApplicationsListDetailState.sortField
        : currentSort,
      selectedIds: new Set<string>(),
      selectedRows: [],
      isSelectingAll: false,
      allMatchingSelected: false,
      isFilterSelection: false,
      excludedEntryIds: new Set<string>(),
    });
  }

  private isFilteredSort(
    key: string,
    filters: ApplicationsListDetailSearchResult['reqFilter'] = this.vm()
      .getFilters,
  ): boolean {
    return (
      (key === 'sequenceNumber' && filters.sequenceNumber !== undefined) ||
      (key === 'feeReq' && filters.feeRequired !== undefined)
    );
  }

  private hasSequenceNumberFilter(): boolean {
    return this.appliedFilters().sequenceNumber !== undefined;
  }

  private hasFeeRequiredFilter(): boolean {
    return this.appliedFilters().feeRequired !== undefined;
  }

  onSearchResult(result: ApplicationsListDetailSearchResult): void {
    const hasErrors = result.errors.length > 0;
    const filters = result.reqFilter;

    this.invalidateSelectAllRequest();
    this.detailSignalState.patch({
      currentPage: 0,
      rows: result.rows,
      totalPages: result.totalPages,
      totalEntries: result.totalEntries,
      selectedIds: new Set<string>(),
      selectedRows: [],
      allMatchingSelected: false,
      updateInvalid: hasErrors,
      errorSummary: hasErrors ? result.errors : [],
      preserveErrorSummaryOnLoad: false,
      getFilters: filters,
      isFilterSelection: false,
      excludedEntryIds: new Set<string>(),
    });
  }

  entryActionUrl(row: Partial<selectedRow>, action: 'open' | 'delete'): string {
    const commands =
      action === 'delete'
        ? ['/applications-list', this.id, row.id, 'delete']
        : [
            '/applications-list',
            this.id,
            this.listStatus() === ApplicationListStatus.CLOSED
              ? 'update-notes'
              : 'update-entry',
            row.id,
          ];
    return this.router.serializeUrl(this.router.createUrlTree(commands));
  }

  async openUpdate(
    row: Partial<selectedRow>,
    event?: MouseEvent,
  ): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }
    if (this.listStatus() === ApplicationListStatus.CLOSED) {
      const navigated = await this.router.navigate([
        '/applications-list',
        this.id,
        'update-notes',
        row.id,
      ]);
      if (navigated && isPlatformBrowser(this.platformId)) {
        window.scrollTo(0, 0);
      }
      return;
    }
    if (!this.canModifyList()) {
      return;
    }
    const navigated = await this.router.navigate(
      ['/applications-list', this.id, 'update-entry', row.id],
      {
        state: {
          appListId: this.id,
          resultApplicantContext: {
            applicant: row.applicant,
            respondent: row.respondent,
            title: row.title,
          },
        },
      },
    );
    if (navigated && isPlatformBrowser(this.platformId)) {
      window.scrollTo(0, 0);
    }
  }

  async onDeleteButtonClick(
    row: Partial<selectedRow>,
    event?: MouseEvent,
  ): Promise<void> {
    if (!handleActionLink(event)) {
      return;
    }
    if (!this.canModifyList() || !this.id || !row?.id) {
      return;
    }

    await this.router.navigate(
      ['/applications-list', this.id, row.id, 'delete'],
      {
        state: {
          row,
        },
      },
    );
  }

  private async setBulkUploadFeeUpdateAvailability(): Promise<void> {
    this.bulkUploadFeeUpdateAvailable.set(false);
    await this.bulkImportGetIds(this.bulkUploadJobId(), false);

    if (!this.bulkUploadedEntryIds?.length) {
      return;
    }

    const preview = await this.getBulkPreview(
      BulkActionType.UPDATE_FEE_DETAILS,
      new Set(this.bulkUploadedEntryIds),
      true,
      false,
    );
    this.bulkUploadFeeUpdateAvailable.set((preview?.eligibleCount ?? 0) > 0);
  }

  private async bulkImportGetIds(
    jobId: string,
    showError = true,
  ): Promise<void> {
    const id = trimToUndefined(jobId);
    this.bulkUploadedEntryIds = [];

    if (!id) {
      return;
    }

    try {
      const newEntryIds = await firstValueFrom(
        this.appListEntriesApi.getBulkResultApplicationListEntriesByJobId({
          jobId: id,
        }),
      );

      if (!newEntryIds.length) {
        if (showError) {
          this.detailSignalState.patch({
            errorSummary: [{ text: 'Failed to get new bulk uploaded IDs' }],
          });
        }
        return;
      }

      this.bulkUploadedEntryIds = newEntryIds;
    } catch (err) {
      if (showError) {
        this.detailSignalState.patch({
          errorSummary: [{ text: getProblemText(err) }],
          bulkUploadDone: false,
        });
      }
    }
  }

  private patchLoadSuccessState(
    patch: Partial<ServerPaginatedSelectionPatch>,
  ): void {
    if (this.loadFailed()) {
      return;
    }

    const vm = this.vm();
    const preserveErrorSummary = vm.preserveErrorSummaryOnLoad;

    this.detailSignalState.patch({
      ...patch,
      isLoading: false,
      updateInvalid: preserveErrorSummary ? vm.updateInvalid : false,
      errorHint: preserveErrorSummary ? vm.errorHint : '',
      errorSummary: preserveErrorSummary ? vm.errorSummary : [],
      preserveErrorSummaryOnLoad: preserveErrorSummary,
    });
  }

  private invalidateSelectAllRequest(): void {
    this.selectAllRequestVersion += 1;
  }

  /**
   * Previews a bulk action using either the active filter selection or explicit IDs.
   * Filter selections include excluded entry IDs; `forceIds` bypasses that mode.
   * A successful preview is stored in component state. Failures return `null` and
   * optionally add an error summary for the user.
   *
   * @param action - Bulk action whose eligible entries are requested.
   * @param entryIds - Explicit IDs, defaulting to the current selected IDs.
   * @param forceIds - Use explicit IDs even when filter selection is active.
   * @param showError - Whether to show API failures in the error summary.
   * @param isCurrent - Whether the caller still expects the response.
   * @returns Preview response, or `null` if the request fails.
   */
  private async getBulkPreview(
    action: BulkActionType,
    entryIds?: Set<string>,
    forceIds = false,
    showError = true,
    isCurrent?: () => boolean,
  ): Promise<BulkActionPreviewResponseDto | null> {
    const vm = this.vm();
    const listId = this.id;
    const isFilterSelection = vm.isFilterSelection && !forceIds;

    const selectionParams: ApplicationListEntryBulkActionSelectionDto = {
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

    const params: ApplicationListEntryBulkActionPreviewRequestDto = {
      action,
      selection: selectionParams,
    };

    try {
      const response = await firstValueFrom(
        this.appListEntriesApi.applicationListEntryBulkActionPreview({
          listId,
          applicationListEntryBulkActionPreviewRequestDto: params,
        }),
      );

      if (isCurrent && !isCurrent()) {
        return null;
      }

      this.detailSignalState.patch({ previewRows: response });
      return response;
    } catch (err) {
      if (isCurrent && !isCurrent()) {
        return null;
      }

      const code = getHttpStatus(err);
      let msg: string;

      if (code === 413) {
        msg =
          'Affected rows exceeds 1050. Please reduce the number of rows selected';
      } else {
        const isALE35 = this.isResponseErrorALE35(err);
        msg = getProblemText(err, isALE35 ? 'title' : 'detail');
        if (isALE35) {
          msg += '. Refresh the list and select the applications again.';
        }
      }

      if (showError) {
        this.detailSignalState.patch({ errorSummary: [{ text: msg }] });
      }
      return null;
    }
  }

  private async handlePrintPage(
    dto: ApplicationListGetPrintDto[],
  ): Promise<void> {
    await handlePrintPagePdf(dto, {
      pdf: this.pdf,
      isBrowser: isPlatformBrowser(this.platformId),
      onError: (message) => this.patchPrintError(message),
      noEntriesMessage: APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
      generateErrorMessage: APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateRetry,
      crestUrl: '/assets/govuk-crest.png',
    });
  }

  private async handlePrintContinuous(
    dto: ApplicationListGetPrintDto[],
  ): Promise<void> {
    await handlePrintContinuousPdf(dto, {
      pdf: this.pdf,
      isBrowser: isPlatformBrowser(this.platformId),
      onError: (message) => this.patchPrintError(message),
      noEntriesMessage: APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
      generateErrorMessage: APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric,
      isClosed: this.listStatus() === ApplicationListStatus.CLOSED,
    });
  }

  private patchPrintError(message: string): void {
    this.detailSignalState.patch({
      errorSummary: [{ text: message }],
    });
  }

  private prefillFromApi(dto: ApplicationListGetDetailDto): void {
    this.originalCourtId = dto.courtId;
    this.listStatus.set(dto.status);
    const duration =
      dto.durationHours !== null || dto.durationMinutes !== null
        ? {
            hours: dto.durationHours ?? null,
            minutes: dto.durationMinutes ?? null,
          }
        : null;

    const listDetails: DetailFormValue = {
      date: dto.date ?? null,
      time: parseTimeToDuration(dto.time),
      description: dto.description ?? '',
      status: dto.status?.toLowerCase() ?? null,
      court: dto.courtCode ?? '',
      location: dto.courtCode ? '' : (dto.otherLocationDescription ?? ''),
      cja: dto.courtCode ? '' : (dto.cjaCode ?? ''),
      duration,
    };

    this.listRow = toRow(dto);
    this.listRow.etag = this.etag; // This isn't stored in the DTO

    this.entryCount = dto.entriesCount ?? this.entryCount;

    this.syncFormAndOriginalListDetail(listDetails, dto.courtName, dto.courtId);

    if (dto.courtCode && dto.courtId !== undefined) {
      this.selectCourthouse(
        toCourtSuggestionItem({
          locationCode: dto.courtCode,
          name: dto.courtName || 'Court details unavailable',
          courtId: dto.courtId,
        }),
      );
    } else if (dto.courtCode) {
      this.setCourthouseSearch(
        `${dto.courtCode} - ${dto.courtName || 'Court details unavailable'}`,
      );
    } else if (dto.cjaCode) {
      const area =
        this.state().cja.find((a) => a.code === dto.cjaCode) ??
        toCjaSuggestionItem({
          code: dto.cjaCode,
          description: '',
        });
      this.selectCja(area);
    }
    this.syncFormPermissions();
  }

  private syncFormPermissions(): void {
    if (!this.canModifyList()) {
      this.form.disable({ emitEvent: false });
    } else if (this.form.controls.description.disabled) {
      this.form.enable({ emitEvent: false });
      // Reapply the existing court vs other-location disabling rules.
      this.form.controls.court.updateValueAndValidity();
    }
  }

  private syncFormAndOriginalListDetail(
    listDetails: DetailFormValue = this.form.getRawValue(),
    courtName?: string,
    courtId?: number,
  ): void {
    this.form.patchValue(listDetails);
    this.originalListDetail = this.form.getRawValue();
    const code = listDetails.court;
    this.retainedCourt$.next(
      code && courtId !== undefined
        ? {
            locationCode: code,
            name: courtName || 'Court details unavailable',
            courtId,
          }
        : null,
    );
    this.originalCourtId = code ? courtId : undefined;
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  private isResponseErrorALE35(err: unknown): boolean {
    if (!(err instanceof HttpErrorResponse) || !err) {
      return false;
    }

    const body: unknown = err.error;
    return (
      typeof body === 'object' &&
      body !== null &&
      'type' in body &&
      body.type === 'ALE-35'
    );
  }
}
