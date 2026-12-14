import { isPlatformBrowser } from '@angular/common';
import { HttpResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  EnvironmentInjector,
  OnInit,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import {
  buildReferenceDateSearchErrors,
  createReferenceDateControl,
  ukToday,
} from '../reference-data/shared/reference-data-date-filter';

import { AsyncJobProgressComponent } from '@components/async-job-progress/async-job-progress.component';
import { DateInputComponent } from '@components/date-input/date-input.component';
import {
  ErrorItem,
  ErrorSummaryComponent,
} from '@components/error-summary/error-summary.component';
import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { NotificationBannerComponent } from '@components/notification-banner/notification-banner.component';
import { PaginationComponent } from '@components/pagination/pagination.component';
import {
  SortableTableComponent,
  TableColumn,
} from '@components/sortable-table/sortable-table.component';
import { STANDARD_APPLICANT_SEARCH_ERROR_MESSAGES } from '@components/standard-applicant-select/util/error-messages';
import {
  mapSaToRow,
  standardAppColumns,
} from '@components/standard-applicant-select/util/standard-applicant-select-row-helpers';
import { SuccessBannerComponent } from '@components/success-banner/success-banner.component';
import { SuggestionsComponent } from '@components/suggestions/suggestions.component';
import { toStandardApplicantSuggestions } from '@components/suggestions/suggestions.types';
import { APPLICATIONS_LIST_ERROR_MESSAGES } from '@constants/applications-list/applications-list.constants';
import { PdfService } from '@core/services/pdf.service';
import {
  GetStandardApplicantsRequestParams,
  PrintStandardApplicantsRequestParams,
  StandardApplicantsApi,
  StandardApplicantsExportRequestParams,
} from '@openapi';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { StandardApplicantsSearchFormService } from '@services/standard-applicants/standard-applicants-search-form.service';
import { StandardApplicantsSearchStateService } from '@services/standard-applicants/standard-applicants-search-state.service';
import { onCreateErrorClick as onCreateErrorClickFn } from '@util/error-click';
import { getProblemText } from '@util/http-error-to-text';
import { MojButtonMenuDirective } from '@util/moj-button-menu';
import { saveCsv as saveCsvFile } from '@util/save-csv';
import { createSignalState, setupLoadEffect } from '@util/signal-state-helpers';
import { toStandardApplicantSortKey } from '@util/standard-applicant-sort-map';
import {
  getDateStamp,
  trimStringToLowerCase,
  trimToUndefined,
} from '@util/string-helpers';
import { SubmittedFieldErrors } from '@util/submitted-field-errors';
import { StandardApplicantRow } from '@util/types/applications-list-entry/types';

export type StandardApplicantFilters = Pick<
  GetStandardApplicantsRequestParams,
  'code' | 'name' | 'to'
>;

export type StandardApplicantsState = {
  hasSearched: boolean;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  sortField: { key: string; direction: 'desc' | 'asc' };
  rows: StandardApplicantRow[];
  isLoading: boolean;
  searchErrors: ErrorItem[];
  exportSuccess: boolean;
  printSuccess: boolean;
  isActionLoading: boolean;
};

const initialStandardApplicantsState: StandardApplicantsState = {
  hasSearched: false,
  currentPage: 0,
  totalPages: 0,
  pageSize: 10,
  sortField: { key: 'code', direction: 'asc' },
  rows: [],
  isLoading: false,
  searchErrors: [],
  exportSuccess: false,
  printSuccess: false,
  isActionLoading: false,
};

/**
 * Standard Applicants
 * Main Component for page /reference-data/standard-applicants
 *
 * Functionality:
 * onSubmit():
 * - GET request to search Standard Applicants
 * - Persists search filters, pagination and sort state
 *
 * onViewClick():
 * - Navigates to the Standard Applicant details page
 *
 * onExportButtonClick():
 * - Downloads matching Standard Applicants as a CSV
 *
 * onPrintButtonClick():
 * - Generates and downloads a PDF of matching Standard Applicants
 *
 * - Validation rules:
 *   - Search code is limited to 10 characters and name to 100 characters.
 */
@Component({
  selector: 'app-standard-applicants',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DateInputComponent,
    SuggestionsComponent,
    PaginationComponent,
    SortableTableComponent,
    ErrorSummaryComponent,
    MojButtonMenuDirective,
    NotificationBannerComponent,
    HelpDetailsComponent,
    SuccessBannerComponent,
    AsyncJobProgressComponent,
  ],
  templateUrl: './standard-applicants.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './standard-applicants.component.scss',
})
export class StandardApplicants implements OnInit {
  private readonly envInjector = inject(EnvironmentInjector);
  private readonly saApi = inject(StandardApplicantsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly searchForm = inject(StandardApplicantsSearchFormService);
  private readonly searchState = inject(StandardApplicantsSearchStateService);
  private readonly document = inject(DOCUMENT);
  private readonly pdfService = inject(PdfService);
  private readonly referenceData = inject(ReferenceDataFacade);

  readonly suggestionSearch = {
    code: signal(''),
    name: signal(''),
  };

  readonly codeSuggestions = computed(() => this.filterSuggestions('code'));
  readonly nameSuggestions = computed(() => this.filterSuggestions('name'));

  private readonly signalState = createSignalState<StandardApplicantsState>(
    initialStandardApplicantsState,
  );
  readonly vm = this.signalState.vm;

  private readonly loadRequest =
    signal<GetStandardApplicantsRequestParams | null>(null);
  private readonly exportRequest =
    signal<StandardApplicantsExportRequestParams | null>(null);
  private readonly printRequest =
    signal<PrintStandardApplicantsRequestParams | null>(null);

  readonly submitted = signal(false);
  readonly submittedFieldErrors = new SubmittedFieldErrors();
  readonly submitAttempt = signal(0);
  private appliedFilters: StandardApplicantFilters = {};
  onCreateErrorClick = onCreateErrorClickFn;

  form = new FormGroup({
    code: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(10)],
    }),
    name: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)],
    }),
    date: createReferenceDateControl(),
  });

  columns: TableColumn[] = [
    ...standardAppColumns,
    { header: 'Actions', field: 'actions', sortable: false },
  ];

  preserveErrOnLoad = signal(false);
  actionType = signal<'CSV' | 'PDF'>('CSV');

  constructor() {
    afterNextRender(() => this.refreshReferenceDataIfNeeded());
  }

  ngOnInit(): void {
    this.setupEffects();
    this.signalState.patch(initialStandardApplicantsState);
    this.restoreSearchState();
    this.setLoadErrorFromNavigation();

    if (this.vm().hasSearched) {
      this.loadStandardApplicants(this.vm().currentPage, this.appliedFilters);
    }
  }

  onSuggestionSearchChange(field: 'code' | 'name', value: string): void {
    this.suggestionSearch[field].set(value);
    this.form.controls[field].setValue(value);
  }

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();
    this.refreshReferenceDataIfNeeded();
    this.submitAttempt.update((attempt) => attempt + 1);
    this.submitted.set(true);
    this.form.markAllAsTouched();
    this.form.updateValueAndValidity({ emitEvent: false });

    this.signalState.patch({
      isLoading: false,
      searchErrors: [],
      exportSuccess: false,
      printSuccess: false,
    });

    const validationErrors = this.buildErrorSummary();
    this.submittedFieldErrors.capture(validationErrors, this.form);
    this.signalState.patch({ searchErrors: validationErrors });
    this.persistFormState();

    if (validationErrors.length) {
      return;
    }

    this.appliedFilters = this.getTrimmedFilters();
    this.signalState.patch({
      hasSearched: true,
      currentPage: 0,
      exportSuccess: false,
    });
    this.persistSearchState();
    this.loadStandardApplicants(0, this.appliedFilters);
  }

  private refreshReferenceDataIfNeeded(): void {
    if (this.referenceData.hasStandardApplicantLoadError()) {
      this.referenceData.refresh();
    }
  }

  async onViewClick(row: StandardApplicantRow): Promise<void> {
    this.signalState.patch({
      searchErrors: [],
    });

    const id = row.standardApplicantId;
    if (id === undefined || !Number.isSafeInteger(id) || id <= 0) {
      this.signalState.patch({
        searchErrors: [
          { text: 'Failed to load standard applicant. No valid ID found' },
        ],
      });
      return;
    }

    this.persistSearchState();

    await this.router.navigate([id], { relativeTo: this.route });
  }

  onExportButtonClick(): void {
    this.actionType.set('CSV');
    this.signalState.patch({
      exportSuccess: false,
      printSuccess: false,
      searchErrors: [],
      isActionLoading: true,
    });
    this.exportRequest.set(this.getParamsForRequest());
  }

  onPrintButtonClick(): void {
    this.actionType.set('PDF');
    this.signalState.patch({
      printSuccess: false,
      exportSuccess: false,
      searchErrors: [],
      isActionLoading: true,
    });
    this.printRequest.set({
      ...this.getParamsForRequest(),
      to: this.appliedFilters.to,
    });
  }

  onSortChange(sort: { key: string; direction: 'desc' | 'asc' }): void {
    if (!this.vm().hasSearched) {
      return;
    }

    this.signalState.patch({ sortField: sort, currentPage: 0 });
    this.persistSearchState();
    this.preserveErrOnLoad.set(false);
    this.loadStandardApplicants(0);
  }

  onPageChange(page: number): void {
    if (!this.vm().hasSearched || this.vm().isLoading) {
      return;
    }

    this.signalState.patch({ currentPage: page });
    this.persistSearchState();
    this.preserveErrOnLoad.set(false);
    this.loadStandardApplicants(page);
  }

  clearSearch(): void {
    this.submitted.set(false);
    this.submittedFieldErrors.clear(this.form);
    this.searchForm.reset();
    this.searchState.reset();
    this.loadRequest.set(null);
    this.exportRequest.set(null);
    this.printRequest.set(null);
    this.form.reset({ date: ukToday() });
    this.suggestionSearch.code.set('');
    this.suggestionSearch.name.set('');
    this.appliedFilters = {};
    this.signalState.patch({
      hasSearched: false,
      currentPage: 0,
      totalPages: 0,
      rows: [],
      isLoading: false,
      searchErrors: [],
      exportSuccess: false,
      printSuccess: false,
      isActionLoading: false,
    });
    this.preserveErrOnLoad.set(false);
  }

  private saveCsv(response: HttpResponse<string>): void {
    if (!response.body) {
      this.signalState.patch({
        exportSuccess: false,
        searchErrors: [
          { text: 'Failed to export CSV. Please try again later' },
        ],
      });
      return;
    }

    saveCsvFile(
      response,
      `standard-applicant-export-csv-${getDateStamp()}.csv`,
      this.document,
      this.platformId,
    );
    this.signalState.patch({ exportSuccess: true });
  }

  /**
   * Registers search, CSV export, and PDF print effects for standard applicants.
   * Each request updates its own loading and feedback state; successful searches
   * also persist the criteria used to restore the page.
   */
  private setupEffects(): void {
    // GET /standard-applicants
    setupLoadEffect(
      {
        request: this.loadRequest,
        load: (params) =>
          this.saApi.getStandardApplicants(params, 'body', false, {
            transferCache: true,
          }),
        onSuccess: (page) => {
          this.signalState.patch({
            rows: (page.content ?? []).map((sa) => mapSaToRow(sa)),
            totalPages: page.totalPages ?? 0,
            isLoading: false,
          });
          this.persistSearchState();
          this.loadRequest.set(null);
        },
        onError: (err) => {
          this.signalState.patch({
            rows: [],
            totalPages: 0,
            isLoading: false,
            searchErrors: [{ id: 'search', text: getProblemText(err) }],
          });
          this.loadRequest.set(null);
        },
      },
      this.envInjector,
    );

    // GET /standard-applicants/export
    setupLoadEffect(
      {
        request: this.exportRequest,
        load: (params) =>
          this.saApi.standardApplicantsExport(params, 'response', false, {
            httpHeaderAccept: 'text/csv',
            transferCache: false,
          }),
        onSuccess: (res) => {
          this.saveCsv(res);
          this.exportRequest.set(null);

          this.signalState.patch({
            isActionLoading: false,
          });
        },
        onError: (err) => {
          this.signalState.patch({
            searchErrors: [{ id: 'search', text: getProblemText(err) }],
            isActionLoading: false,
          });
          this.exportRequest.set(null);
        },
      },
      this.envInjector,
    );

    // GET /standard-applicants/reports/print
    setupLoadEffect(
      {
        request: this.printRequest,
        load: (params: PrintStandardApplicantsRequestParams) =>
          this.saApi.printStandardApplicants(params),
        onSuccess: async (res) => {
          if (!res?.applicants.length) {
            this.signalState.patch({
              searchErrors: [
                {
                  id: 'search',
                  text:
                    APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric +
                    ' Please try again later',
                },
              ],
              isActionLoading: false,
            });
            return;
          }

          try {
            await this.pdfService.generateStandardApplicantsPdf(res);
            this.signalState.patch({ printSuccess: true });
          } catch {
            this.signalState.patch({
              searchErrors: [
                {
                  id: 'search',
                  text: APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateRetry,
                },
              ],
            });
          } finally {
            this.printRequest.set(null);
            this.signalState.patch({
              isActionLoading: false,
            });
          }
        },
        onError: (err) => {
          this.signalState.patch({
            searchErrors: [{ id: 'search', text: getProblemText(err) }],
            isActionLoading: false,
          });
          this.printRequest.set(null);
        },
      },
      this.envInjector,
    );
  }

  private filterSuggestions(field: 'code' | 'name') {
    const query = trimStringToLowerCase(this.suggestionSearch[field]());

    if (!query) {
      return [];
    }

    return toStandardApplicantSuggestions(
      this.referenceData
        .standardApplicants()
        .map((applicant) => applicant[field]),
    ).filter(({ label }) => trimStringToLowerCase(label).includes(query));
  }

  private restoreSearchState(): void {
    const storedForm = this.searchForm.state();
    this.form.patchValue(storedForm, { emitEvent: false });
    this.suggestionSearch.code.set(storedForm.code);
    this.suggestionSearch.name.set(storedForm.name);

    const storedState = this.searchState.state();

    this.appliedFilters = { ...storedState.appliedFilters };
    this.signalState.patch({
      hasSearched: storedState.hasSearched,
      currentPage: storedState.currentPage,
      pageSize: storedState.pageSize,
      sortField: { ...storedState.sortField },
    });
  }

  private persistSearchState(): void {
    this.persistFormState();
    this.searchState.setState({
      hasSearched: this.vm().hasSearched,
      currentPage: this.vm().currentPage,
      pageSize: this.vm().pageSize,
      sortField: { ...this.vm().sortField },
      appliedFilters: { ...this.appliedFilters },
    });
  }

  private persistFormState(): void {
    this.searchForm.setState(this.form.getRawValue());
  }

  private buildErrorSummary(): ErrorItem[] {
    return buildReferenceDateSearchErrors(
      this.form,
      STANDARD_APPLICANT_SEARCH_ERROR_MESSAGES,
    );
  }

  private getTrimmedFilters(): StandardApplicantFilters {
    const code = this.form.controls.code.value.trim();
    const name = this.form.controls.name.value.trim();

    return {
      code: code || undefined,
      name: name || undefined,
      to: this.form.controls.date.value ?? undefined,
    };
  }

  private loadStandardApplicants(
    page: number,
    filters: StandardApplicantFilters = this.appliedFilters,
  ): void {
    const sort = this.vm().sortField;
    const apiSortKey = toStandardApplicantSortKey(sort.key);

    this.signalState.patch({
      currentPage: page,
      isLoading: true,
      searchErrors: this.preserveErrOnLoad() ? this.vm().searchErrors : [], // Keep on load error if present
    });

    this.loadRequest.set({
      code: filters.code,
      name: filters.name,
      to: filters.to,
      pageNumber: page,
      pageSize: this.vm().pageSize,
      sort: [`${apiSortKey},${sort.direction}`],
    });
  }

  private setLoadErrorFromNavigation(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const errorExists =
      this.route.snapshot.queryParamMap.get('applicantDetailFailedToLoad') ===
      'error';
    const state = history.state as { loadError?: string } | null;
    const errMsg = state?.loadError;

    if (!errorExists || !errMsg) {
      return;
    }

    this.preserveErrOnLoad.set(true);
    this.signalState.patch({
      searchErrors: [{ text: errMsg }],
    });
  }

  private getParamsForRequest(): StandardApplicantsExportRequestParams {
    const sort = this.vm().sortField;
    return {
      code: trimToUndefined(this.appliedFilters.code),
      name: trimToUndefined(this.appliedFilters.name),
      sort: [`${toStandardApplicantSortKey(sort.key)},${sort.direction}`],
    };
  }
}
