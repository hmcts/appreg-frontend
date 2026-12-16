import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  EnvironmentInjector,
  OnInit,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import {
  ApplicationsListEntryMoveState,
  entryMoveClearPatch,
  initialApplicationsListEntryMoveState,
} from './util';

import { loadQuery } from '@components/applications-list/util/load-query';
import {
  ApplicationEntriesMoveContext,
  toRow,
} from '@components/applications-list-entry-detail/util/routing-state-util';
import { ApplicationsListFormComponent } from '@components/applications-list-form/applications-list-form.component';
import { buildSuggestionsFacade } from '@components/applications-list-form/facade/applications-list-form.facade';
import { BreadcrumbsComponent } from '@components/breadcrumbs/breadcrumbs.component';
import { ErrorSummaryComponent } from '@components/error-summary/error-summary.component';
import { NotificationBannerComponent } from '@components/notification-banner/notification-banner.component';
import { PageHeaderComponent } from '@components/page-header/page-header.component';
import { PaginationComponent } from '@components/pagination/pagination.component';
import {
  SortableTableComponent,
  TableColumn,
} from '@components/sortable-table/sortable-table.component';
import { APPLICATION_ENTRIES_MOVE_COLUMNS } from '@constants/application-list-detail-bulk-operations/bulk-action';
import {
  APPLICATIONS_LIST_COLUMNS_ACTION,
  APPLICATIONS_LIST_FORM_ERROR_MESSAGES,
  APPLICATION_LIST_SORT_MAP,
} from '@constants/applications-list/applications-list.constants';
import { DateTimePipe } from '@core/pipes/dateTime.pipe';
import {
  ApplicationListGetFilterDto,
  ApplicationListGetSummaryDto,
  ApplicationListsApi,
  GetApplicationListsRequestParams,
} from '@openapi';
import { ApplicationListRecordsService } from '@services/applications-list/application-list-records.service';
import { ApplicationsListFormService } from '@services/applications-list/applications-list-form.service';
import { buildApplicationsListErrorSummary } from '@services/applications-list/build-applications-list-error-summary';
import {
  ApplicationListSearchFormService,
  DEFAULT_STATE,
  SearchFormValue,
} from '@services/applications-list/searchform/application-list-search-form.service';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { handleActionLink } from '@util/action-link';
import { onCreateErrorClick as onCreateErrorClickFn } from '@util/error-click';
import { getProblemText } from '@util/http-error-to-text';
import { PlaceFieldsBase } from '@util/place-fields.base';
import { createSignalState, setupLoadEffect } from '@util/signal-state-helpers';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';
import { withDisabledColumnSort } from '@util/table-column-sort';
import { sortRows } from '@util/table-sort';
import { ApplicationListRow } from '@util/types/application-list/types';
import { addLocationValidatorsToForm } from '@validators/add-location-validators-to-form';

/**
 * Move Application List Entries
 * Main Component for page /applications-list/:id/move
 *
 * Note:
 * The source Application List is excluded from the search
 * results and users may also create a new target Application List.
 * Restricts searches to OPEN Application Lists only
 *
 * Functionality:
 * onSearch():
 * - GET request to search for eligible target Application Lists
 * - Validates search criteria before submitting
 *
 * onSelect():
 * - Navigates to the confirmation page with the selected target Application List
 * and selected Application List Entries
 *
 * onSortChange()/onPageChange():
 * - Supports server-side sorting and pagination of target Application Lists
 *
 * onSortChangeSelected()/onPageChangeSelected():
 * - Provides client-side sorting and pagination of selected Application List Entries
 */
@Component({
  selector: 'app-applications-list-entry-move',
  imports: [
    BreadcrumbsComponent,
    SortableTableComponent,
    PageHeaderComponent,
    ApplicationsListFormComponent,
    PaginationComponent,
    DateTimePipe,
    ReactiveFormsModule,
    ErrorSummaryComponent,
    NotificationBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './applications-list-entry-move.component.html',
})
export class ApplicationsListEntryMoveComponent
  extends PlaceFieldsBase
  implements OnInit
{
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly formSvc = inject(ApplicationsListFormService);
  private readonly searchForm = inject(ApplicationListSearchFormService);
  private readonly appListsApi = inject(ApplicationListsApi);
  private readonly refField = inject(ReferenceDataFacade);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly envInjector = inject(EnvironmentInjector);

  // Initialise signal state
  private readonly moveEntrySignalState =
    createSignalState<ApplicationsListEntryMoveState>(
      initialApplicationsListEntryMoveState,
    );
  private readonly moveEntryState = this.moveEntrySignalState.state;
  private readonly moveEntryPatch = this.moveEntrySignalState.patch;
  readonly vm = this.moveEntrySignalState.vm;

  private readonly storedRecordsState = inject(ApplicationListRecordsService);
  readonly storedRecordsVm = this.storedRecordsState.vm;
  readonly searchSummaryItems = computed(() => [
    ...(this.storedRecordsVm().submitted ? this.vm().searchErrors : []),
    ...this.referenceDataErrorItems(),
  ]);

  private readonly loadRequest =
    signal<GetApplicationListsRequestParams | null>(null);
  readonly submittedFieldErrors = new SubmittedFieldErrors();
  readonly submitAttempt = signal(0);

  readonly searchFormState = this.searchForm.state;

  override form = this.formSvc.createSearchForm();
  suggestionsFacade = buildSuggestionsFacade(this);

  onCreateErrorClick = onCreateErrorClickFn;

  columnsEntries = APPLICATION_ENTRIES_MOVE_COLUMNS;
  private readonly appliedFilters = computed(
    () => this.moveEntryState().appliedFilters,
  );

  private readonly columnsState = computed(() =>
    withDisabledColumnSort(
      APPLICATIONS_LIST_COLUMNS_ACTION,
      this.disabledSortColumns(),
    ),
  );

  get columnsLists(): TableColumn[] {
    return this.columnsState();
  }
  readonly disabledSortColumns = computed<readonly string[]>(() =>
    this.filteredSortColumns(),
  );

  private readonly pageSize = 10;
  readonly currentPage = signal(0);
  readonly totalPages = computed(() =>
    Math.ceil(this.vm().selectedEntries.length / this.pageSize),
  );

  readonly moveSort = signal<{ key: string; direction: 'asc' | 'desc' }>({
    key: '',
    direction: 'asc',
  });

  showPagination = computed(
    () => this.vm().selectedEntries.length > this.pageSize,
  );

  readonly sortedRows = computed(() => {
    const { key, direction } = this.moveSort();
    const rows = this.vm().selectedEntries;
    return key ? sortRows(rows, { key, direction }) : rows;
  });

  readonly paginatedRows = computed(() => {
    const start = this.currentPage() * this.pageSize;
    return this.sortedRows().slice(start, start + this.pageSize);
  });

  readonly errorMap = APPLICATIONS_LIST_FORM_ERROR_MESSAGES;

  // Nav state to /applications-list/create
  get createListState(): {
    createMoveTargetList: boolean;
    originalListId: string;
    entriesToMove: ApplicationEntriesMoveContext[];
  } {
    return {
      createMoveTargetList: true,
      originalListId: this.moveEntryState().listId,
      entriesToMove: this.moveEntryState().selectedEntries,
    };
  }

  ngOnInit(): void {
    this.initPlaceFields(this.form, this.refField);

    this.moveEntryPatch({
      listId: this.route.snapshot.paramMap.get('id') ?? undefined,
    });

    this.moveEntryPatch({
      selectedEntries: isPlatformBrowser(this.platformId)
        ? ((
            history.state as {
              entriesToMove?: ApplicationEntriesMoveContext[];
            }
          )?.entriesToMove ?? [])
        : [],
    });

    if (
      !this.moveEntryState().listId ||
      !this.moveEntryState().selectedEntries.length
    ) {
      void this.router.navigate(['../'], { relativeTo: this.route });
    }

    this.setupEffects();

    addLocationValidatorsToForm(this.form, () => this.state());

    // We can only move to open applications lists, force status to open
    this.form.patchValue({ status: 'open' });

    this.storedRecordsState.patch({
      rows: [],
      totalPages: 0,
      currentPage: 0,
      submitted: false,
    });
  }

  constructor() {
    super();
    afterNextRender(() => {
      if (this.referenceDataErrorItems().length) {
        this.refField.refresh();
      }
    });
  }

  onSearch(event: SubmitEvent): void {
    // Search applications list
    event.preventDefault();
    this.submitAttempt.update((attempt) => attempt + 1);
    this.moveEntryPatch({
      searchErrors: [],
      searchDone: false,
      isLoading: false,
    });

    this.storedRecordsState.patch({
      rows: [],
      totalPages: 0,
      currentPage: 0,
    });

    this.form.markAllAsTouched();
    this.form.updateValueAndValidity({ emitEvent: false });

    const validationErrors = buildApplicationsListErrorSummary(
      this.form,
      this.errorMap,
    );
    this.submittedFieldErrors.capture(validationErrors, this.form);
    if (validationErrors.length) {
      this.storedRecordsState.patch({ submitted: true });
      this.moveEntryPatch({ searchErrors: validationErrors });
      return;
    }

    const filters = loadQuery(this.form);
    this.moveEntryPatch({ appliedFilters: filters });
    this.loadApplicationsLists(filters);
  }

  moveConfirmUrl(targetList: ApplicationListRow): string {
    return this.router.serializeUrl(
      this.router.createUrlTree(
        ['/applications-list', this.moveEntryState().listId, 'move', 'confirm'],
        { queryParams: { targetListId: targetList.id } },
      ),
    );
  }

  onSelect(targetList: ApplicationListRow, event?: MouseEvent): void {
    if (!handleActionLink(event)) {
      return;
    }

    const { listId, selectedEntries } = this.moveEntryState();

    if (!listId || !targetList.id || !selectedEntries.length) {
      return;
    }

    void this.router.navigate(
      ['/applications-list', listId, 'move', 'confirm'],
      {
        queryParams: { targetListId: targetList.id },
        state: {
          entriesToMove: selectedEntries,
          targetList,
        },
      },
    );
  }

  onSortChange(sort: { key: string; direction: 'desc' | 'asc' }): void {
    if (this.filteredSortColumns().includes(sort.key)) {
      return;
    }

    this.moveEntryPatch({
      sortField: {
        key: APPLICATION_LIST_SORT_MAP[sort.key] ?? sort.key,
        direction: sort.direction,
      },
    });
    this.storedRecordsState.patch({ currentPage: 0 });
    this.loadApplicationsLists(this.moveEntryState().appliedFilters);
  }

  onPageChange(page: number): void {
    this.storedRecordsState.patch({ currentPage: page });
    this.loadApplicationsLists(this.moveEntryState().appliedFilters);
  }

  onSortChangeSelected(sort: { key: string; direction: 'desc' | 'asc' }): void {
    this.moveSort.set(sort);
    this.currentPage.set(0);
  }

  onPageChangeSelected(page: number): void {
    this.currentPage.set(page);
  }

  toggleAdvancedSearch(): void {
    this.searchForm.patchState({
      isAdvancedSearch: !this.searchForm.state().isAdvancedSearch,
    });
  }

  clearSearch(): void {
    this.submittedFieldErrors.clear(this.form);
    this.moveEntryPatch(entryMoveClearPatch());
    this.storedRecordsState.patch({ submitted: false, rows: [] });

    this.searchForm.reset();
    this.form.reset(this.searchForm.state());
    this.form.patchValue({ status: 'open' });

    // clear PlaceFieldsBase signal state
    this.resetPlaceSearch();
  }

  private loadApplicationsLists(
    filter: ApplicationListGetFilterDto = loadQuery(this.form),
  ): void {
    this.moveEntryPatch({ isLoading: true });

    this.searchForm.setState({
      ...DEFAULT_STATE,
      ...this.form.getRawValue(),
      isAdvancedSearch: this.searchForm.state().isAdvancedSearch,
    } as SearchFormValue);

    const r = this.storedRecordsState.state();

    const paramSort = [
      `${this.moveEntryState().sortField.key},${this.moveEntryState().sortField.direction}`,
    ];

    const params: GetApplicationListsRequestParams = {
      pageNumber: r.currentPage,
      pageSize: r.pageSize,
      sort: paramSort,
      filter,
    };

    this.loadRequest.set(params);
  }

  private filteredSortColumns(): readonly string[] {
    const filters = this.appliedFilters();
    const disabled = ['status'];

    if (filters.date) {
      disabled.push('date');
    }
    if (filters.time) {
      disabled.push('time');
    }
    if (filters.courtLocationCode || filters.cjaCode) {
      disabled.push('location');
    }

    return disabled;
  }

  private setupEffects(): void {
    setupLoadEffect(
      {
        request: this.loadRequest,
        load: (params) =>
          this.appListsApi.getApplicationLists(params, undefined, undefined, {
            transferCache: true,
          }),
        onSuccess: (page) => {
          // Exclude original list in presented rows
          const content: ApplicationListGetSummaryDto[] =
            page.content.filter(
              (item) => item.id !== this.moveEntryState().listId,
            ) ?? [];
          this.moveEntryPatch({
            searchErrors: [],
            isLoading: false,
            searchDone: true,
          });

          this.storedRecordsState.patch({
            submitted: true,
            totalPages: page.totalPages ?? 0,
            rows: content.map((x) => toRow(x)),
          });
          this.loadRequest.set(null);
        },
        onError: (err) => {
          const msg = getProblemText(err);
          this.moveEntryPatch({
            isLoading: false,
            searchErrors: [{ id: 'search', text: msg }],
            searchDone: true,
          });
          this.storedRecordsState.patch({
            submitted: true,
            rows: [],
            totalPages: 0,
          });
          this.loadRequest.set(null);
        },
      },
      this.envInjector,
    );
  }

  private resetPlaceSearch(): void {
    this.setCjaSearch('');
    this.patch({ filteredCja: [] });

    this.setCourthouseSearch('');
    this.patch({ filteredCourthouses: [] });
  }
}
