import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import {
  LOCALE_ID,
  PLATFORM_ID,
  type WritableSignal,
  signal,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  Router,
  RouterLink,
  convertToParamMap,
} from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { Applications } from '@components/applications/applications.component';
import { type ApplicationsState } from '@components/applications/util/applications.state';
import { SortableTableComponent } from '@components/sortable-table/sortable-table.component';
import { APPLICATIONS_PREVIEW_STORAGE } from '@constants/applications/applications.constants';
import { APPLICATIONS_LIST_ERROR_MESSAGES } from '@constants/applications-list/applications-list.constants';
import { PdfService } from '@core/services/pdf.service';
import {
  ApplicationListEntriesApi,
  ApplicationListGetPrintDto,
  ApplicationListStatus,
  ApplicationListsApi,
  BulkActionPreviewResponseDto,
  BulkActionType,
  EntryGetFilterDto,
  EntryGetSummaryDto,
  EntryPage,
} from '@openapi';
import { ApplicationsSearchFormService } from '@services/applications/applications-search-form.service';
import { ApplicationsSearchStateService } from '@services/applications/applications-search-state.service';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { ApplicationRow } from '@shared-types/applications/applications.type';

interface HasLoadQuery {
  loadQuery(): EntryGetFilterDto;
}

function appStateSignal(
  component: Applications,
): WritableSignal<ApplicationsState> {
  return (
    component as unknown as {
      appState: { state: WritableSignal<ApplicationsState> };
    }
  ).appState.state;
}

function makeEntry(
  overrides?: Partial<EntryGetSummaryDto>,
): EntryGetSummaryDto {
  return {
    id: 'row-1',
    applicationTitle: 'Some title',
    isFeeRequired: true,
    isResulted: false,
    status: 'OPEN' as ApplicationListStatus,
    ...overrides,
  };
}

function makePrintDto(
  overrides?: Partial<ApplicationListGetPrintDto>,
): ApplicationListGetPrintDto {
  return {
    date: '2026-04-29',
    time: '10:00',
    entries: [],
    ...overrides,
  };
}

function makeSelectedRow(
  id: string,
  applicationListId: string,
): ApplicationRow {
  return {
    id,
    date: '',
    applicant: '',
    respondent: '',
    title: '',
    fee: '',
    resulted: '',
    status: '',
    applicationListId,
  };
}

const flushSignalEffects = async (
  fixture: ComponentFixture<Applications>,
): Promise<void> => {
  fixture.detectChanges();
  await fixture.whenStable();
  await Promise.resolve();
  fixture.detectChanges();
  await fixture.whenStable();
  await Promise.resolve();
  fixture.detectChanges();
};

const RESTORED_APPLICANT_ORG = 'Persisted Applicant Organisation';
const RESTORED_ENTRY_ID = 'persisted-entry';
const RESTORED_LIST_ID = 'persisted-list';
const SYNTHETIC_APPLICANT_NAME = 'Synthetic Applicant Ltd';
const SYNTHETIC_RESPONDENT_NAME = 'Synthetic Respondent';

describe('ApplicationsComponent', () => {
  let component: Applications;
  let fixture: ComponentFixture<Applications>;
  let searchFormService: ApplicationsSearchFormService;
  let searchStateService: ApplicationsSearchStateService;
  const applicationCodes = signal<
    ReturnType<ReferenceDataFacade['applicationCodes']>
  >([]);
  const setApplicationTitles = (titles: string[]) => {
    applicationCodes.set(
      titles.map((title, index) => ({
        applicationCode: `APP-${index}`,
        title,
      })),
    );
  };
  const standardApplicants = signal<
    ReturnType<ReferenceDataFacade['standardApplicants']>
  >([]);
  const referenceDataLoadError = signal(false);
  const placeReferenceDataLoadError = signal(false);
  const standardApplicantLoadError = signal(false);

  const referenceDataFacadeStub: Pick<
    ReferenceDataFacade,
    | 'cja$'
    | 'courtLocations$'
    | 'applicationCodes'
    | 'standardApplicants'
    | 'hasLoadError'
    | 'hasPlaceLoadError'
    | 'hasStandardApplicantLoadError'
    | 'refresh'
  > = {
    cja$: of([]),
    courtLocations$: of([]),
    applicationCodes,
    standardApplicants,
    hasLoadError: referenceDataLoadError,
    hasPlaceLoadError: placeReferenceDataLoadError,
    hasStandardApplicantLoadError: standardApplicantLoadError,
    refresh: jest.fn(),
  };

  const getEntriesMock: jest.MockedFunction<
    ApplicationListEntriesApi['getEntries']
  > = jest.fn();
  const bulkActionPreviewMock: jest.MockedFunction<
    ApplicationListEntriesApi['bulkActionPreview']
  > = jest.fn();

  const appListEntriesApiStub: Pick<
    ApplicationListEntriesApi,
    'getEntries' | 'bulkActionPreview'
  > = {
    getEntries: getEntriesMock,
    bulkActionPreview: bulkActionPreviewMock,
  };

  const printApplicationListsMock = jest.fn();
  const appListsApiStub = {
    printApplicationLists: printApplicationListsMock,
  } as unknown as Pick<ApplicationListsApi, 'printApplicationLists'>;

  const pdfServiceStub: jest.Mocked<
    Pick<
      PdfService,
      | 'generatePagedApplicationListPdf'
      | 'generateContinuousApplicationListsPdf'
    >
  > = {
    generatePagedApplicationListPdf: jest.fn(),
    generateContinuousApplicationListsPdf: jest.fn(),
  };

  beforeEach(async () => {
    getEntriesMock.mockReset();
    bulkActionPreviewMock.mockReset();
    printApplicationListsMock.mockReset();
    pdfServiceStub.generatePagedApplicationListPdf.mockReset();
    pdfServiceStub.generateContinuousApplicationListsPdf.mockReset();
    applicationCodes.set([]);
    standardApplicants.set([]);
    referenceDataLoadError.set(false);
    placeReferenceDataLoadError.set(false);
    standardApplicantLoadError.set(false);
    jest.mocked(referenceDataFacadeStub.refresh).mockClear();

    // default: empty page response
    getEntriesMock.mockReturnValue(
      of(
        new HttpResponse<EntryPage>({
          body: {
            content: [],
            totalPages: 0,
            totalElements: 0,
            number: 0,
          } as unknown as EntryPage,
        }),
      ),
    );
    bulkActionPreviewMock.mockReturnValue(
      of({
        action: BulkActionType.RESULT_SELECTED,
        limit: 100,
        selectedCount: 0,
        eligibleCount: 0,
        ineligibleCount: 0,
        entryIds: [],
        entries: [],
      } as BulkActionPreviewResponseDto) as unknown as ReturnType<
        ApplicationListEntriesApi['bulkActionPreview']
      >,
    );
    await TestBed.configureTestingModule({
      imports: [Applications],
      providers: [
        { provide: LOCALE_ID, useValue: 'en-GB' },
        { provide: ReferenceDataFacade, useValue: referenceDataFacadeStub },
        { provide: ApplicationListEntriesApi, useValue: appListEntriesApiStub },
        { provide: ApplicationListsApi, useValue: appListsApiStub },
        { provide: PdfService, useValue: pdfServiceStub },
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { data: {} },
            params: of({}),
            queryParams: of({}),
            queryParamMap: of(convertToParamMap({})),
            paramMap: of(convertToParamMap({})),
          },
        },
      ],
    }).compileComponents();

    searchFormService = TestBed.inject(ApplicationsSearchFormService);
    searchStateService = TestBed.inject(ApplicationsSearchStateService);
    searchFormService.reset();
    searchStateService.reset();

    fixture = TestBed.createComponent(Applications);
    component = fixture.componentInstance;
    bulkActionPreviewMock.mockImplementation((request) => {
      const entries = component.vm().selectedRows.map((row) =>
        makeEntry({
          id: row.id,
          listId: row.applicationListId,
          date: row.date,
          applicationTitle: row.title,
          status: row.status as ApplicationListStatus,
        }),
      );

      return of({
        action: request.bulkActionPreviewRequestDto.action,
        limit: 100,
        selectedCount: entries.length,
        eligibleCount: entries.length,
        ineligibleCount: 0,
        entryIds: entries.map((entry) => entry.id),
        entries,
      }) as unknown as ReturnType<
        ApplicationListEntriesApi['bulkActionPreview']
      >;
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows and clears an application-title-only reference error summary', () => {
    expect(placeReferenceDataLoadError()).toBe(false);
    referenceDataLoadError.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('There is a problem');
    expect(fixture.nativeElement.textContent).toContain(
      'Failed to load reference data',
    );

    referenceDataLoadError.set(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(
      'Failed to load reference data',
    );
  });

  it('refreshes an application-title error after rendering', async () => {
    fixture.destroy();
    referenceDataLoadError.set(true);
    fixture = TestBed.createComponent(Applications);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();

    expect(referenceDataFacadeStub.refresh).toHaveBeenCalledTimes(1);
  });

  it('shows and retries an applicant-only reference-data failure after rendering and on search', async () => {
    fixture.destroy();
    standardApplicantLoadError.set(true);
    fixture = TestBed.createComponent(Applications);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();

    expect(referenceDataFacadeStub.refresh).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain(
      'Failed to load standard applicant suggestions',
    );

    component.onSubmit(new SubmitEvent('submit'));
    expect(referenceDataFacadeStub.refresh).toHaveBeenCalledTimes(2);

    standardApplicantLoadError.set(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(
      'Failed to load standard applicant suggestions',
    );
  });

  it('synchronises Advanced search after an error reveal and supports immediate collapse/reopen', () => {
    const details = fixture.nativeElement.querySelector(
      'details.govuk-details:last-of-type',
    ) as HTMLDetailsElement;
    const event = { target: details } as unknown as Event;
    details.open = true;
    component.onAdvancedToggle(event);
    expect(component.vm().isAdvancedSearch).toBe(true);
    expect(
      TestBed.inject(ApplicationsSearchFormService).state().isAdvancedSearch,
    ).toBe(true);
    component.toggleAdvancedSearch();
    expect(component.vm().isAdvancedSearch).toBe(false);
    component.toggleAdvancedSearch();
    expect(component.vm().isAdvancedSearch).toBe(true);
    details.open = false;
    component.onAdvancedToggle(event);
    expect(
      TestBed.inject(ApplicationsSearchFormService).state().isAdvancedSearch,
    ).toBe(false);
  });

  it('renders application title as a search criterion', () => {
    expect(fixture.nativeElement.textContent).toContain('Application title');
  });

  describe('application title suggestions', () => {
    it('filters titles case-insensitively, removes duplicates, and limits results to 20', () => {
      const titles = [
        'Private Prosecution',
        'Private Prosecution',
        ...Array.from(
          { length: 21 },
          (_, index) => `Private application ${index}`,
        ),
      ];
      setApplicationTitles(titles);

      component.onApplicationTitleInputChange('  PRIVATE  ');

      expect(component.filteredApplicationTitles()).toHaveLength(20);
      expect(component.filteredApplicationTitles()[0]).toEqual({
        kind: 'app-code-title',
        applicationCode: 'APP-0',
        title: 'Private Prosecution',
        label: 'Private Prosecution',
        value: 'Private Prosecution',
      });
      expect(
        component
          .filteredApplicationTitles()
          .filter(
            (suggestion) =>
              suggestion.label.toLowerCase() === 'private prosecution',
          ),
      ).toHaveLength(1);
    });

    it('returns no suggestions for an empty query', () => {
      setApplicationTitles(['Private Prosecution']);

      expect(component.filteredApplicationTitles()).toEqual([]);
    });

    it('selects a rendered suggestion and submits the selected title with its original casing', () => {
      setApplicationTitles(['Private Prosecution', 'Private Applications Act']);
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector(
        '#applicationTitle',
      ) as HTMLInputElement;
      input.focus();
      input.value = 'private prosecution';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();

      const options = fixture.nativeElement.querySelectorAll(
        '#applicationTitle-listbox [role="option"]',
      ) as NodeListOf<HTMLElement>;
      expect(options).toHaveLength(1);
      expect(options[0].textContent?.trim()).toBe('Private Prosecution');
      options[0].click();
      fixture.detectChanges();

      expect(input.value).toBe('Private Prosecution');
      expect(component.form.controls.applicationTitle.value).toBe(
        'Private Prosecution',
      );

      component.onSubmit({
        preventDefault: jest.fn(),
      } as unknown as SubmitEvent);

      expect(getEntriesMock).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: { applicationTitle: 'Private Prosecution' },
        }),
        undefined,
        undefined,
        expect.any(Object),
      );
    });

    it('keeps unmatched free text as the application title search filter', () => {
      setApplicationTitles(['Private Prosecution']);
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector(
        '#applicationTitle',
      ) as HTMLInputElement;
      input.value = 'Other title';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();

      expect(component.form.controls.applicationTitle.value).toBe(
        'Other title',
      );
      expect(component.filteredApplicationTitles()).toEqual([]);

      component.onSubmit({
        preventDefault: jest.fn(),
      } as unknown as SubmitEvent);

      expect(getEntriesMock).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: { applicationTitle: 'Other title' },
        }),
        undefined,
        undefined,
        expect.any(Object),
      );
    });

    it('restores the title into the input and clears it with the search', () => {
      searchFormService.patchState({ applicationTitle: 'Private Prosecution' });

      const restoredFixture = TestBed.createComponent(Applications);
      restoredFixture.detectChanges();

      expect(
        (
          restoredFixture.nativeElement.querySelector(
            '#applicationTitle',
          ) as HTMLInputElement
        ).value,
      ).toBe('Private Prosecution');

      restoredFixture.componentInstance.clearSearch();
      restoredFixture.detectChanges();

      expect(
        (
          restoredFixture.nativeElement.querySelector(
            '#applicationTitle',
          ) as HTMLInputElement
        ).value,
      ).toBe('');
    });
  });

  describe('standard applicant code suggestions', () => {
    it('filters by code and submits the selected code with its original casing', () => {
      standardApplicants.set([
        { code: 'ORG01', name: 'Example Organisation' },
        { code: 'OTHER', name: 'ORG01 Services' },
      ]);
      component.toggleAdvancedSearch();
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      const input = el.querySelector<HTMLInputElement>('#applicant-code')!;
      input.focus();
      input.value = 'org';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();

      const options = el.querySelectorAll<HTMLElement>(
        '#applicant-code-listbox [role="option"]',
      );
      expect(
        Array.from(options, (option) => option.textContent?.trim()),
      ).toEqual(['ORG01']);
      options[0].click();
      fixture.detectChanges();

      expect(input.value).toBe('ORG01');
      expect(component.form.controls.standardApplicantCode.value).toBe('ORG01');

      component.onSubmit(new SubmitEvent('submit'));

      expect(getEntriesMock).toHaveBeenCalledWith(
        expect.objectContaining({ filter: { standardApplicantCode: 'ORG01' } }),
        undefined,
        undefined,
        expect.any(Object),
      );
    });

    it('submits an unmatched code, restores it, and clears it with the search', () => {
      component.toggleAdvancedSearch();
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      const input = el.querySelector<HTMLInputElement>('#applicant-code')!;
      input.value = 'UNKNOWN';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();

      component.onSubmit(new SubmitEvent('submit'));

      expect(getEntriesMock).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: { standardApplicantCode: 'UNKNOWN' },
        }),
        undefined,
        undefined,
        expect.any(Object),
      );

      const restoredFixture = TestBed.createComponent(Applications);
      restoredFixture.detectChanges();
      const restoredEl: HTMLElement = restoredFixture.nativeElement;
      const restoredInput =
        restoredEl.querySelector<HTMLInputElement>('#applicant-code')!;
      expect(restoredInput.value).toBe('UNKNOWN');

      restoredFixture.componentInstance.clearSearch();
      restoredFixture.detectChanges();

      expect(restoredInput.value).toBe('');
    });
  });

  it('renders Open as a link to the entry with its navigation state', () => {
    appStateSignal(component).update((s) => ({
      ...s,
      rows: [makeEntry({ id: 'row-1', listId: 'list-1' })],
    }));
    fixture.detectChanges();
    const link: HTMLAnchorElement =
      fixture.nativeElement.querySelector('tbody a');
    expect(link).not.toBeNull();
    expect(link.textContent?.trim()).toBe('Open');
    expect(link.getAttribute('href')).toBe(
      '/applications-list/list-1/update-entry/row-1',
    );
    expect(link.hasAttribute('role')).toBe(false);
    expect(
      fixture.debugElement.query(By.css('tbody a')).injector.get(RouterLink)
        .state,
    ).toEqual({ fromApplicationsPage: true });
  });

  it('renders table actions outside the caption and configures server-side sorting', () => {
    appStateSignal(component).update((s) => ({
      ...s,
      rows: [makeEntry({ id: 'row-1' })],
    }));
    fixture.detectChanges();

    const table = fixture.debugElement.query(
      By.directive(SortableTableComponent),
    ).componentInstance as SortableTableComponent;

    expect(table.clientOrServerSort()).toBe('server');
    const caption = fixture.nativeElement.querySelector('caption');
    expect(caption.textContent.trim()).toBe('Application list entries');
    expect(caption.classList.contains('govuk-visually-hidden')).toBe(true);
    expect(caption.querySelector('button')).toBeNull();
    const actions = fixture.nativeElement.querySelector('[tableActions]');
    expect(actions).not.toBeNull();
    expect(actions.closest('table')).toBeNull();
    expect(actions.textContent).toContain('Actions');
    expect(actions.querySelector('h2').textContent.trim()).toBe(
      'Application list entries',
    );
    expect(actions.querySelector('.table-caption__actions')).not.toBeNull();
  });

  it('renders errorSummary when action-level errors are present', () => {
    appStateSignal(component).update((s) => ({
      ...s,
      errorSummary: [{ text: 'Select all failed' }],
      searchErrors: [{ id: 'search-error', text: 'Search failed' }],
    }));

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Select all failed');
    expect(fixture.nativeElement.textContent).not.toContain('Search failed');
  });

  it('restores the previous successful search state and reruns the query when the page is recreated', () => {
    getEntriesMock.mockClear();
    getEntriesMock.mockReturnValue(
      of({
        content: [
          makeEntry({ id: RESTORED_ENTRY_ID, listId: RESTORED_LIST_ID }),
        ],
        totalPages: 3,
        totalElements: 21,
        number: 1,
      } as unknown as EntryPage) as unknown as ReturnType<
        ApplicationListEntriesApi['getEntries']
      >,
    );

    appStateSignal(component).update((s) => ({
      ...s,
      currentPage: 1,
      isAdvancedSearch: true,
      sortField: { key: 'title', direction: 'asc' },
    }));
    component.form.patchValue({ applicantOrg: RESTORED_APPLICANT_ORG });

    component.loadApplications();
    expect(component.searchStatus()).toBe('21 results found.');

    const freshFixture = TestBed.createComponent(Applications);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();

    expect(getEntriesMock).toHaveBeenCalledTimes(2);
    expect(getEntriesMock.mock.calls[1][0]).toEqual(
      expect.objectContaining({
        pageNumber: 1,
        sort: ['applicationTitle,asc'],
        filter: { applicantOrganisation: RESTORED_APPLICANT_ORG },
      }),
    );
    expect(freshComponent.form.controls.applicantOrg.value).toBe(
      RESTORED_APPLICANT_ORG,
    );
    expect(freshComponent.vm().rows.map((row) => row.id)).toEqual([
      RESTORED_ENTRY_ID,
    ]);
    expect(freshComponent.vm().currentPage).toBe(1);
    expect(freshComponent.vm().totalPages).toBe(3);
    expect(freshComponent.vm().totalEntries).toBe(21);
    expect(freshComponent.vm().sortField).toEqual({
      key: 'title',
      direction: 'asc',
    });
    expect(freshComponent.vm().isAdvancedSearch).toBe(true);
    expect(freshComponent.vm().getFilters).toEqual({
      applicantOrganisation: RESTORED_APPLICANT_ORG,
    });
  });

  it('uses freshly fetched rows for a restored search', () => {
    getEntriesMock.mockClear();
    getEntriesMock
      .mockReturnValueOnce(
        of({
          content: [
            makeEntry({
              id: RESTORED_ENTRY_ID,
              listId: RESTORED_LIST_ID,
              applicationTitle: 'Original title',
            }),
          ],
          totalPages: 3,
          totalElements: 21,
          number: 1,
        } as unknown as EntryPage) as unknown as ReturnType<
          ApplicationListEntriesApi['getEntries']
        >,
      )
      .mockReturnValueOnce(
        of({
          content: [
            makeEntry({
              id: RESTORED_ENTRY_ID,
              listId: RESTORED_LIST_ID,
              applicationTitle: 'Updated title',
            }),
          ],
          totalPages: 3,
          totalElements: 21,
          number: 1,
        } as unknown as EntryPage) as unknown as ReturnType<
          ApplicationListEntriesApi['getEntries']
        >,
      );

    appStateSignal(component).update((s) => ({
      ...s,
      currentPage: 1,
      isAdvancedSearch: true,
      sortField: { key: 'title', direction: 'asc' },
    }));
    component.form.patchValue({ applicantOrg: RESTORED_APPLICANT_ORG });
    component.loadApplications();

    const freshFixture = TestBed.createComponent(Applications);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();

    expect(getEntriesMock).toHaveBeenCalledTimes(2);
    expect(getEntriesMock.mock.calls[1][0]).toEqual(
      expect.objectContaining({
        pageNumber: 1,
        sort: ['applicationTitle,asc'],
        filter: { applicantOrganisation: RESTORED_APPLICANT_ORG },
      }),
    );
    expect(freshComponent.vm().rows.map((row) => row.applicationTitle)).toEqual(
      ['Updated title'],
    );
  });

  it('clears the stored search state when the search is cleared', () => {
    getEntriesMock.mockClear();
    getEntriesMock.mockReturnValueOnce(
      of({
        content: [
          makeEntry({ id: RESTORED_ENTRY_ID, listId: RESTORED_LIST_ID }),
        ],
        totalPages: 1,
        totalElements: 1,
        number: 0,
      } as unknown as EntryPage) as unknown as ReturnType<
        ApplicationListEntriesApi['getEntries']
      >,
    );

    component.form.patchValue({ applicantOrg: RESTORED_APPLICANT_ORG });
    component.loadApplications();

    component.clearSearch();

    const freshFixture = TestBed.createComponent(Applications);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();

    expect(freshComponent.form.controls.applicantOrg.value).toBe('');
    expect(freshComponent.vm().rows).toEqual([]);
    expect(freshComponent.vm().isSearch).toBe(false);
    expect(freshComponent.vm().getFilters).toEqual({});
  });

  it('restores the advanced search state after it is toggled', () => {
    component.toggleAdvancedSearch();

    const freshFixture = TestBed.createComponent(Applications);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();

    expect(freshComponent.vm().isAdvancedSearch).toBe(true);
  });

  describe('onSubmit validation', () => {
    const submitSearch = () => {
      const event = {
        preventDefault: jest.fn(),
        submitter: { value: 'search' } as HTMLButtonElement,
      } as unknown as SubmitEvent;

      component.onSubmit(event);
      fixture.detectChanges();

      return event;
    };

    it('does not disable the Search button when all filters are empty', () => {
      component.form.reset({
        date: null,
        applicantOrg: '',
        respondentOrg: '',
        applicantSurname: '',
        respondentSurname: '',
        applicationTitle: '',
        location: '',
        standardApplicantCode: '',
        respondentPostcode: '',
        accountReference: '',
        court: '',
        cja: '',
        status: null,
      });

      fixture.detectChanges();

      const button: HTMLButtonElement =
        fixture.nativeElement.querySelector('#search');

      expect(button).toBeTruthy();
      expect(button.disabled).toBe(false);
    });

    it('updates the persistent status for repeated searches returning the same count', () => {
      const response = new Subject<EntryPage>();
      getEntriesMock.mockReturnValue(response);
      fixture.detectChanges();
      const status = fixture.nativeElement.querySelector('[role="status"]');
      for (let attempt = 0; attempt < 2; attempt++) {
        component.loadApplications();
        fixture.detectChanges();
        expect(status.textContent).toContain('Searching');
        response.next({
          content: [],
          totalElements: 0,
          totalPages: 0,
        } as EntryPage);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role="status"]')).toBe(
          status,
        );
        expect(status.textContent).toContain('No results found.');
      }
    });

    it.each(['success', 'failure'])(
      'blocks Clear search until the entries search finishes with %s',
      (outcome) => {
        const response = new Subject<EntryPage>();
        getEntriesMock.mockReturnValue(response);
        const root: HTMLElement = fixture.nativeElement;
        const clear = root.querySelector<HTMLButtonElement>(
          'form .govuk-button-group button[type="button"]',
        )!;
        component.form.controls.status.setValue(ApplicationListStatus.OPEN);

        root.querySelector<HTMLButtonElement>('#search')!.click();
        fixture.detectChanges();

        expect(clear.disabled).toBe(true);
        clear.click();
        expect(component.form.controls.status.value).toBe(
          ApplicationListStatus.OPEN,
        );

        if (outcome === 'success') {
          response.next({
            content: [makeEntry({ id: 'entry-1' })],
            totalElements: 1,
            totalPages: 1,
          } as EntryPage);
          response.complete();
        } else {
          response.error(new Error('Search failed'));
        }
        fixture.detectChanges();

        expect(clear.disabled).toBe(false);
        if (outcome === 'success') {
          expect(root.querySelector('app-sortable-table')).not.toBeNull();
        }
        clear.click();
        fixture.detectChanges();

        expect(root.querySelector('app-sortable-table')).toBeNull();
        expect(component.searchStatus()).toBe('');
      },
    );

    it('keeps Search disabled until the entries request succeeds', () => {
      const response = new Subject<HttpResponse<EntryPage>>();
      getEntriesMock.mockReturnValue(response);

      component.loadApplications();

      expect(component.vm().isLoading).toBe(true);

      response.next(
        new HttpResponse<EntryPage>({
          body: {
            content: [],
            totalPages: 0,
            totalElements: 0,
            pageNumber: 0,
            pageSize: 0,
            elementsOnPage: 0,
          },
        }),
      );

      expect(component.vm().isLoading).toBe(false);
    });

    it('re-enables Search when the entries request fails', () => {
      const response = new Subject<HttpResponse<EntryPage>>();
      getEntriesMock.mockReturnValue(response);

      component.loadApplications();
      expect(component.vm().isLoading).toBe(true);

      response.error(new Error('Search failed'));

      expect(component.vm().isLoading).toBe(false);
      expect(component.searchStatus()).toBe('');
    });

    it('when submitted with no params: sets invalid search criteria error and does not call API', () => {
      getEntriesMock.mockClear();

      component.form.reset({
        date: null,
        applicantOrg: '',
        respondentOrg: '',
        applicantSurname: '',
        respondentSurname: '',
        applicationTitle: '',
        location: '',
        standardApplicantCode: '',
        respondentPostcode: '',
        accountReference: '',
        court: '',
        cja: '',
        status: null,
      });

      const preventDefault = jest.fn();

      const event = {
        preventDefault,
        submitter: { value: 'search' } as HTMLButtonElement,
      } as unknown as SubmitEvent;

      component.onSubmit(event);

      expect(preventDefault).toHaveBeenCalled();

      expect(getEntriesMock).not.toHaveBeenCalled();
      expect(component.vm().submitted).toBe(true);

      expect(component.vm().searchErrors).toEqual([
        expect.objectContaining({
          id: 'search-error',
          text: expect.stringContaining('Invalid search criteria'),
        }),
      ]);
    });

    it('does not show a court error for an empty search', () => {
      submitSearch();

      const courtInput: HTMLInputElement =
        fixture.nativeElement.querySelector('#court');

      expect(
        component.form.controls.court.hasError('courtOrLocCjaRequired'),
      ).toBe(true);
      expect(courtInput.classList).not.toContain('govuk-input--error');
    });

    it('when submitted with a param: calls loadApplications (and API) rather than invalid search criteria', () => {
      getEntriesMock.mockClear();

      appStateSignal(component).update((s) => ({
        ...s,
        currentPage: 3,
      }));

      component.form.patchValue({ applicantOrg: 'Some Org' });

      submitSearch();

      expect(getEntriesMock).toHaveBeenCalledTimes(1);
      expect(component.vm().currentPage).toBe(0);
      expect(
        component.vm().searchErrors.some((e) => e.id === 'search-error'),
      ).toBe(false);
    });

    it('when submitted with application title only: searches using the application title filter', () => {
      getEntriesMock.mockClear();

      component.form.patchValue({ applicationTitle: 'Private prosecution' });

      submitSearch();

      expect(getEntriesMock).toHaveBeenCalledTimes(1);
      const [params] = getEntriesMock.mock.calls[0];
      expect(params?.filter).toEqual({
        applicationTitle: 'Private prosecution',
      });
      expect(
        component.vm().searchErrors.some((e) => e.id === 'search-error'),
      ).toBe(false);
    });

    it.each([
      [
        'more than 500 characters',
        'A'.repeat(501),
        'Application title must be 500 characters or fewer',
      ],
      [
        'invalid characters',
        'Private prosecution #1',
        'Application title contains invalid characters',
      ],
    ])(
      'when submitted with application title containing %s: shows a validation error and does not call API',
      (_caseName, applicationTitle, errorText) => {
        getEntriesMock.mockClear();

        component.form.patchValue({ applicationTitle });

        submitSearch();

        expect(getEntriesMock).not.toHaveBeenCalled();
        expect(component.vm().searchErrors).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: 'applicationTitle',
              href: '#applicationTitle',
              text: errorText,
            }),
          ]),
        );
        expect(
          component.vm().searchErrors.some((e) => e.id === 'search-error'),
        ).toBe(false);
      },
    );

    it('resets sort to the default when a new search is submitted', () => {
      getEntriesMock.mockClear();

      appStateSignal(component).update((s) => ({
        ...s,
        isLoading: false,
        sortField: { key: 'status', direction: 'asc' },
      }));

      component.form.patchValue({ applicantOrg: 'Some Org' });

      submitSearch();

      expect(component.vm().sortField).toEqual({
        key: 'date',
        direction: 'desc',
      });

      const [params] = getEntriesMock.mock.calls[0];
      expect(params?.sort).toEqual(['date,desc']);
    });

    it('prioritises field validation errors (e.g. postcode too long) over invalid search criteria', () => {
      getEntriesMock.mockClear();

      appStateSignal(component).update((s) => ({
        ...s,
        rows: [makeEntry({ id: 'existing-row' })],
      }));

      component.form.patchValue({ respondentPostcode: 'AB12 3CDE' });

      submitSearch();

      expect(getEntriesMock).not.toHaveBeenCalled();

      // Should be a field error, not invalid search criteria
      expect(
        component.vm().searchErrors.some((e) => e.id === 'search-error'),
      ).toBe(false);

      expect(component.vm().searchErrors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'respondentPostcode',
            href: '#respondentPostcode',
            text: 'Postcode must be 8 characters or fewer',
          }),
        ]),
      );
      expect(component.vm().rows.map((row) => row.id)).toEqual([
        'existing-row',
      ]);
    });

    it('clears selecting mode when an invalid submit interrupts a pending select-all', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        isSelectingAll: true,
      }));

      component.form.patchValue({ respondentPostcode: 'AB12 3CDE' });

      submitSearch();

      expect(component.vm().isSelectingAll).toBe(false);
    });
  });

  describe('loadQuery', () => {
    it('maps and trims form values into EntryGetFilterDto', () => {
      component.form.patchValue({
        date: ' 2025-01-02 ',
        court: '  Some Court  ',
        location: '  Other site ',
        cja: ' CJA01 ',
        applicantOrg: '  Org Ltd ',
        applicantSurname: '  Smith ',
        respondentOrg: ' Resp Org ',
        respondentSurname: '  Jones ',
        applicationTitle: '  Private prosecution ',
        respondentPostcode: '  AB1 2CD ',
        standardApplicantCode: '  STD123 ',
        accountReference: '  ACC-999 ',
        status: 'open',
      });

      const filter = (component as unknown as HasLoadQuery).loadQuery();

      expect(filter).toEqual(
        expect.objectContaining({
          date: '2025-01-02',
          courtCode: 'Some Court',
          otherLocationDescription: 'Other site',
          cjaCode: 'CJA01',
          applicantOrganisation: 'Org Ltd',
          applicantSurname: 'Smith',
          respondentOrganisation: 'Resp Org',
          respondentSurname: 'Jones',
          applicationTitle: 'Private prosecution',
          respondentPostcode: 'AB1 2CD',
          standardApplicantCode: 'STD123',
          accountReference: 'ACC-999',
        }),
      );

      component.form.reset({ date: '   ' });
      const emptyFilter = (component as unknown as HasLoadQuery).loadQuery();
      expect(emptyFilter.date).toBeUndefined();
    });

    it('maps and trims applicant and respondent names', () => {
      component.form.patchValue({
        applicantName: `  ${SYNTHETIC_APPLICANT_NAME} `,
        respondentName: ` ${SYNTHETIC_RESPONDENT_NAME}  `,
      });

      const filter = (component as unknown as HasLoadQuery).loadQuery();

      expect(filter).toEqual({
        applicantName: SYNTHETIC_APPLICANT_NAME,
        respondentName: SYNTHETIC_RESPONDENT_NAME,
      });
    });

    it.each([
      ['empty', ''],
      ['whitespace-only', '   '],
      ['null', null],
    ])('leaves out %s applicant and respondent names', (_caseName, value) => {
      component.form.patchValue({
        applicantName: value,
        respondentName: value,
        applicantOrg: 'Synthetic Org',
      });

      const filter = (component as unknown as HasLoadQuery).loadQuery();

      expect(filter).toEqual({ applicantOrganisation: 'Synthetic Org' });
      expect(filter).not.toHaveProperty('applicantName');
      expect(filter).not.toHaveProperty('respondentName');
    });

    it('saves applicant and respondent names to the form service on submit', () => {
      component.form.patchValue({
        applicantName: SYNTHETIC_APPLICANT_NAME,
        respondentName: SYNTHETIC_RESPONDENT_NAME,
      });

      component.onSubmit({
        preventDefault: jest.fn(),
      } as unknown as SubmitEvent);

      expect(searchFormService.state()).toEqual(
        expect.objectContaining({
          applicantName: SYNTHETIC_APPLICANT_NAME,
          respondentName: SYNTHETIC_RESPONDENT_NAME,
        }),
      );
    });

    it('restores applicant and respondent names from the form service', () => {
      searchFormService.patchState({
        applicantName: SYNTHETIC_APPLICANT_NAME,
        respondentName: SYNTHETIC_RESPONDENT_NAME,
      });

      const restoredFixture = TestBed.createComponent(Applications);
      const restored = restoredFixture.componentInstance;
      restoredFixture.detectChanges();

      expect(restored.form.controls.applicantName.value).toBe(
        SYNTHETIC_APPLICANT_NAME,
      );
      expect(restored.form.controls.respondentName.value).toBe(
        SYNTHETIC_RESPONDENT_NAME,
      );
      expect(
        (
          restoredFixture.nativeElement.querySelector(
            '#applicantName',
          ) as HTMLInputElement
        ).value,
      ).toBe(SYNTHETIC_APPLICANT_NAME);
      expect(
        (
          restoredFixture.nativeElement.querySelector(
            '#respondentName',
          ) as HTMLInputElement
        ).value,
      ).toBe(SYNTHETIC_RESPONDENT_NAME);
      expect((restored as unknown as HasLoadQuery).loadQuery()).toEqual({
        applicantName: SYNTHETIC_APPLICANT_NAME,
        respondentName: SYNTHETIC_RESPONDENT_NAME,
      });
    });

    it('empties applicant and respondent names when the search is cleared', () => {
      component.form.patchValue({
        applicantName: SYNTHETIC_APPLICANT_NAME,
        respondentName: SYNTHETIC_RESPONDENT_NAME,
      });
      component.onSubmit({
        preventDefault: jest.fn(),
      } as unknown as SubmitEvent);
      fixture.detectChanges();

      component.clearSearch();
      fixture.detectChanges();

      expect(component.form.controls.applicantName.value).toBe('');
      expect(component.form.controls.respondentName.value).toBe('');
      expect(searchFormService.state().applicantName).toBe('');
      expect(searchFormService.state().respondentName).toBe('');
      expect(
        (
          fixture.nativeElement.querySelector(
            '#applicantName',
          ) as HTMLInputElement
        ).value,
      ).toBe('');
      expect(
        (
          fixture.nativeElement.querySelector(
            '#respondentName',
          ) as HTMLInputElement
        ).value,
      ).toBe('');
      expect((component as unknown as HasLoadQuery).loadQuery()).toEqual({});
    });
  });

  describe('applicant and respondent name fields', () => {
    it.each([
      ['applicantName', 'Applicant name'],
      ['respondentName', 'Respondent name'],
    ])(
      'renders %s with its label, hint and a 300 character limit',
      (id, label) => {
        const root = fixture.nativeElement as HTMLElement;
        const input = root.querySelector(`#${id}`) as HTMLInputElement;

        expect(root.querySelector(`label[for="${id}"]`)?.textContent).toContain(
          label,
        );
        expect(root.querySelector(`#${id}-hint`)?.textContent?.trim()).toBe(
          "Part of an organisation name, or a person's first and last name",
        );
        expect(input.getAttribute('aria-describedby')).toBe(`${id}-hint`);
        expect(input.getAttribute('maxlength')).toBe('300');
      },
    );

    it('searches by applicant name alone', () => {
      getEntriesMock.mockClear();
      component.form.patchValue({ applicantName: SYNTHETIC_APPLICANT_NAME });

      component.onSubmit({
        preventDefault: jest.fn(),
      } as unknown as SubmitEvent);

      expect(getEntriesMock).toHaveBeenCalledTimes(1);
      expect(getEntriesMock.mock.calls[0][0]?.filter).toEqual({
        applicantName: SYNTHETIC_APPLICANT_NAME,
      });
      expect(component.vm().searchErrors).toEqual([]);
    });

    it.each([
      [
        'applicantName',
        'Applicant name must be 300 characters or fewer',
      ] as const,
      [
        'respondentName',
        'Respondent name must be 300 characters or fewer',
      ] as const,
    ])(
      'blocks the search and links the summary to #%s when the name is longer than 300 characters',
      (controlName, errorText) => {
        getEntriesMock.mockClear();
        component.form.patchValue({ [controlName]: 'A'.repeat(301) });

        component.onSubmit({
          preventDefault: jest.fn(),
        } as unknown as SubmitEvent);
        fixture.detectChanges();

        expect(getEntriesMock).not.toHaveBeenCalled();
        expect(component.vm().searchErrors).toEqual([
          { id: controlName, href: `#${controlName}`, text: errorText },
        ]);
        expect(
          (fixture.nativeElement as HTMLElement)
            .querySelector(`#${controlName}-error`)
            ?.textContent?.trim(),
        ).toContain(errorText);
      },
    );

    it('accepts names of exactly 300 characters', () => {
      component.form.patchValue({
        applicantName: 'A'.repeat(300),
        respondentName: 'B'.repeat(300),
      });

      expect(component.form.controls.applicantName.valid).toBe(true);
      expect(component.form.controls.respondentName.valid).toBe(true);
    });
  });

  describe('loadApplications', () => {
    it('still loads applications when stale searchErrors are present', () => {
      getEntriesMock.mockClear();

      appStateSignal(component).update((s) => ({
        ...s,
        searchErrors: [{ id: 'x', text: 'err' }],
        isLoading: false,
      }));

      component.loadApplications();

      expect(getEntriesMock).toHaveBeenCalledTimes(1);
    });

    it('does nothing when already loading', () => {
      getEntriesMock.mockClear();

      appStateSignal(component).update((s) => ({ ...s, isLoading: true }));

      component.loadApplications();

      expect(getEntriesMock).not.toHaveBeenCalled();
    });

    it('calls API with empty filter when all filters are empty', () => {
      getEntriesMock.mockClear();

      component.form.reset({
        date: null,
        applicantOrg: '',
        respondentOrg: '',
        applicantSurname: '',
        respondentSurname: '',
        applicationTitle: '',
        location: '',
        standardApplicantCode: '',
        respondentPostcode: '',
        accountReference: '',
        court: '',
        cja: '',
        status: null,
      });

      appStateSignal(component).update((s) => ({
        ...s,
        searchErrors: [],
        isLoading: false,
      }));

      component.loadApplications();

      expect(getEntriesMock).toHaveBeenCalledTimes(1);
      const [params, , , options] = getEntriesMock.mock.calls[0];

      expect(params?.pageNumber).toBe(component.vm().currentPage);
      expect(params?.pageSize).toBe(component.vm().pageSize);
      expect(params?.sort).toEqual(['date,desc']);
      expect(params?.filter).toEqual({});
      expect(options).toEqual(
        expect.objectContaining({
          transferCache: false,
        }),
      );
    });

    it('calls API with correct params and updates rows and pagination on success', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        currentPage: 2,
        pageSize: 25,
        isLoading: false,
      }));

      component.form.patchValue({ applicantOrg: 'Org Ltd' });

      getEntriesMock.mockClear();
      getEntriesMock.mockReturnValueOnce(
        of({
          content: [makeEntry({ id: 'row-1' })],
          totalPages: 5,
          totalElements: 11,
          number: 1,
        } as unknown as EntryPage) as unknown as ReturnType<
          ApplicationListEntriesApi['getEntries']
        >,
      );

      component.loadApplications();

      expect(getEntriesMock).toHaveBeenCalledTimes(1);
      const [params, , , options] = getEntriesMock.mock.calls[0];

      expect(params?.pageNumber).toBe(component.vm().currentPage);
      expect(params?.pageSize).toBe(component.vm().pageSize);
      expect(params?.sort).toEqual(['date,desc']);
      expect(params?.filter).toEqual(
        expect.objectContaining({
          applicantOrganisation: 'Org Ltd',
        }),
      );
      expect(options).toEqual(
        expect.objectContaining({
          transferCache: false,
        }),
      );

      expect(component.vm().rows.map((r) => r.id)).toEqual(['row-1']);
      expect(component.vm().totalPages).toBe(5);
      expect(component.vm().totalEntries).toBe(11);
      expect(component.vm().currentPage).toBe(2);
      expect(component.vm().isLoading).toBe(false);
    });

    it('handles API error by setting searchErrors and clearing loading state', () => {
      component.form.patchValue({ applicantOrg: 'Org Ltd' });

      getEntriesMock.mockClear();
      getEntriesMock.mockReturnValueOnce(throwError(() => new Error('boom')));

      appStateSignal(component).update((s) => ({
        ...s,
        searchErrors: [],
        isLoading: false,
        errorHint: '',
      }));

      component.loadApplications();

      expect(getEntriesMock).toHaveBeenCalledTimes(1);
      expect(component.vm().isLoading).toBe(false);
      expect(component.vm().errorHint).toBe('There is a problem');
      expect(component.vm().searchErrors).toHaveLength(1);
      expect(component.vm().searchErrors[0].text).toContain(
        'There was a problem retrieving the applications',
      );
    });
  });

  describe('pagination', () => {
    it('onPageChange updates currentPage and reloads applications', () => {
      const loadSpy = jest.spyOn(component, 'loadApplications');

      component.onPageChange(3);

      expect(component.vm().currentPage).toBe(3);
      expect(loadSpy).toHaveBeenCalledTimes(1);
    });

    it('onPageChange uses the last successful filters instead of the live form', () => {
      getEntriesMock.mockClear();

      appStateSignal(component).update((s) => ({
        ...s,
        getFilters: { applicantOrganisation: 'Saved Org' },
        isLoading: false,
      }));

      component.form.patchValue({ respondentPostcode: 'AB12 3CDE' });

      component.onPageChange(2);

      expect(getEntriesMock).toHaveBeenCalledTimes(1);
      const [params] = getEntriesMock.mock.calls[0];
      expect(params?.pageNumber).toBe(2);
      expect(params?.sort).toEqual(['date,desc']);
      expect(params?.filter).toEqual({
        applicantOrganisation: 'Saved Org',
      });
    });
  });

  describe('sorting', () => {
    it('onSortChange stores the UI sort key, resets to the first page, and reloads applications', () => {
      const loadSpy = jest.spyOn(component, 'loadApplications');

      appStateSignal(component).update((s) => ({
        ...s,
        currentPage: 3,
      }));

      component.onSortChange({ key: 'title', direction: 'asc' });

      expect(component.vm().sortField).toEqual({
        key: 'title',
        direction: 'asc',
      });
      expect(component.vm().currentPage).toBe(0);
      expect(loadSpy).toHaveBeenCalledWith(component.vm().getFilters);
    });

    it('disables status sorting when a status filter is selected', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        getFilters: { status: ApplicationListStatus.OPEN },
      }));

      expect(
        component.columns().find((column) => column.field === 'status'),
      ).toEqual(expect.objectContaining({ sortable: false }));
    });

    it('disables date sorting for exact date filters but keeps partial columns sortable', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        getFilters: {
          date: '2026-10-01',
          applicantName: 'smith',
          applicationTitle: 'order',
        },
      }));

      expect(component.disabledSortColumns()).toEqual(['date']);
      expect(
        component.columns().find((column) => column.field === 'date'),
      ).toEqual(expect.objectContaining({ sortable: false }));
      expect(
        component.columns().find((column) => column.field === 'applicant'),
      ).not.toEqual(expect.objectContaining({ sortable: false }));
      expect(
        component.columns().find((column) => column.field === 'title'),
      ).not.toEqual(expect.objectContaining({ sortable: false }));
    });

    it('renders the status header as non-sortable when a status filter has been applied', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        rows: [makeEntry({ id: 'row-1' })],
        getFilters: { status: ApplicationListStatus.OPEN },
      }));
      fixture.detectChanges();

      const statusHeader = fixture.debugElement
        .queryAll(By.css('th'))
        .find((header) => header.nativeElement.textContent.includes('Status'));

      expect(statusHeader).toBeTruthy();
      expect(statusHeader?.query(By.css('button'))).toBeNull();
      expect(statusHeader?.attributes['aria-sort']).toBeUndefined();
    });

    it('ignores status sort changes when a status filter has been applied', () => {
      const loadSpy = jest.spyOn(component, 'loadApplications');
      appStateSignal(component).update((s) => ({
        ...s,
        currentPage: 3,
        sortField: { key: 'date', direction: 'desc' },
        getFilters: { status: ApplicationListStatus.OPEN },
      }));

      component.onSortChange({ key: 'status', direction: 'asc' });

      expect(component.vm().sortField).toEqual({
        key: 'date',
        direction: 'desc',
      });
      expect(component.vm().currentPage).toBe(3);
      expect(loadSpy).not.toHaveBeenCalled();
    });

    it('ignores date sort changes when an exact date filter has been applied', () => {
      const loadSpy = jest.spyOn(component, 'loadApplications');
      appStateSignal(component).update((s) => ({
        ...s,
        currentPage: 3,
        sortField: { key: 'status', direction: 'asc' },
        getFilters: { date: '2026-10-01' },
      }));

      component.onSortChange({ key: 'date', direction: 'asc' });

      expect(component.vm().sortField).toEqual({
        key: 'status',
        direction: 'asc',
      });
      expect(component.vm().currentPage).toBe(3);
      expect(loadSpy).not.toHaveBeenCalled();
    });

    it('keeps status sorting disabled when the draft form status is cleared before submitting', () => {
      const loadSpy = jest.spyOn(component, 'loadApplications');
      appStateSignal(component).update((s) => ({
        ...s,
        currentPage: 3,
        sortField: { key: 'date', direction: 'desc' },
        getFilters: { status: ApplicationListStatus.OPEN },
      }));
      component.form.controls.status.setValue(null);

      expect(
        component.columns().find((column) => column.field === 'status'),
      ).toEqual(expect.objectContaining({ sortable: false }));

      component.onSortChange({ key: 'status', direction: 'asc' });

      expect(component.vm().sortField).toEqual({
        key: 'date',
        direction: 'desc',
      });
      expect(component.vm().currentPage).toBe(3);
      expect(loadSpy).not.toHaveBeenCalled();
    });

    it('keeps status sorting enabled when the draft form status is selected before submitting', () => {
      const loadSpy = jest.spyOn(component, 'loadApplications');
      appStateSignal(component).update((s) => ({
        ...s,
        currentPage: 3,
        getFilters: {},
      }));
      component.form.controls.status.setValue('open');

      expect(
        component.columns().find((column) => column.field === 'status'),
      ).not.toEqual(expect.objectContaining({ sortable: false }));

      component.onSortChange({ key: 'status', direction: 'asc' });

      expect(component.vm().sortField).toEqual({
        key: 'status',
        direction: 'asc',
      });
      expect(component.vm().currentPage).toBe(0);
      expect(loadSpy).toHaveBeenCalledWith(component.vm().getFilters);
    });

    it('maps UI column keys to API sort keys', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        isLoading: false,
        sortField: { key: 'applicant', direction: 'asc' },
      }));

      getEntriesMock.mockClear();

      component.loadApplications();

      const [params] = getEntriesMock.mock.calls[0];
      expect(params?.sort).toEqual(['applicantName,asc']);
    });
  });

  describe('row selection', () => {
    it('stores selected ids from the table', () => {
      const selectedIds = new Set(['entry-1', 'entry-2']);

      component.onSelectedIdsChange(selectedIds);

      expect(component.vm().selectedIds).toBe(selectedIds);
    });

    it('header select-all switches to filter selection without fetching IDs', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        rows: [
          makeEntry({ id: 'entry-1', listId: 'list-a' }),
          makeEntry({ id: 'entry-2', listId: 'list-b' }),
        ],
        totalEntries: 4,
        getFilters: { applicantOrganisation: 'Org Ltd' },
      }));

      component.onHeaderSelectAllChange(true);

      expect(bulkActionPreviewMock).not.toHaveBeenCalled();
      expect(component.vm().selectedIds).toEqual(
        new Set(['entry-1', 'entry-2']),
      );
      expect(component.vm().isFilterSelection).toBe(true);
      expect(component.vm().isSelectingAll).toBe(false);
      expect(component.vm().allMatchingSelected).toBe(true);
    });

    it('keeps manually unselected ids as exclusions for a filter selection', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        rows: [
          makeEntry({ id: 'entry-1' }),
          makeEntry({ id: 'entry-2' }),
          makeEntry({ id: 'entry-3' }),
        ],
        totalEntries: 3,
        selectedIds: new Set(['entry-1', 'entry-2', 'entry-3']),
        isFilterSelection: true,
        allMatchingSelected: true,
      }));

      component.onSelectedIdsChange(new Set(['entry-1', 'entry-3']));

      expect(component.vm().excludedEntryIds).toEqual(new Set(['entry-2']));

      bulkActionPreviewMock.mockReturnValueOnce(
        of({
          action: BulkActionType.RESULT_SELECTED,
          limit: 100,
          selectedCount: 2,
          eligibleCount: 2,
          ineligibleCount: 0,
          entryIds: ['entry-1', 'entry-3'],
          entries: [],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['bulkActionPreview']
        >,
      );

      void (
        component as unknown as {
          getBulkPreviewData: (action: BulkActionType) => Promise<unknown>;
        }
      ).getBulkPreviewData(BulkActionType.RESULT_SELECTED);

      expect(bulkActionPreviewMock).toHaveBeenCalledWith({
        bulkActionPreviewRequestDto: expect.objectContaining({
          action: BulkActionType.RESULT_SELECTED,
          selection: expect.objectContaining({
            selectionType: 'FILTER',
            excludedEntryIds: ['entry-2'],
          }),
        }),
      });
    });

    it('keeps selected rows from other pages and replaces only current-page selections', () => {
      const previousPageRow = makeSelectedRow('entry-page-1', 'list-a');
      const deselectedCurrentPageRow = makeSelectedRow(
        'entry-page-3',
        'list-c',
      );
      const selectedCurrentPageRow = makeSelectedRow('entry-page-2', 'list-b');

      appStateSignal(component).update((s) => ({
        ...s,
        rows: [
          makeEntry({ id: 'entry-page-2', listId: 'list-b' }),
          makeEntry({ id: 'entry-page-3', listId: 'list-c' }),
        ],
        selectedRows: [previousPageRow, deselectedCurrentPageRow],
      }));

      component.onSelectedRowsChange([selectedCurrentPageRow]);

      expect(component.vm().selectedRows).toEqual([
        previousPageRow,
        selectedCurrentPageRow,
      ]);
    });

    it('clears selection when header select-all is unchecked', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedIds: new Set(['entry-1']),
        selectedRows: [makeSelectedRow('entry-1', 'list-a')],
        allMatchingSelected: true,
        isSelectingAll: true,
      }));

      component.onHeaderSelectAllChange(false);

      expect(component.vm().selectedIds.size).toBe(0);
      expect(component.vm().selectedRows).toEqual([]);
      expect(component.vm().allMatchingSelected).toBe(false);
      expect(component.vm().isSelectingAll).toBe(false);
    });
  });

  it('leaves modified Update notes link clicks to the browser', async () => {
    const event = new MouseEvent('click', { ctrlKey: true, cancelable: true });
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate');
    bulkActionPreviewMock.mockClear();

    await component.onUpdateNotesClick(
      {
        ...makeSelectedRow('entry-1', 'list-1'),
        status: ApplicationListStatus.CLOSED,
      },
      event,
    );

    expect(event.defaultPrevented).toBe(false);
    expect(bulkActionPreviewMock).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  describe('onUpdateNotesClick', () => {
    it('navigates to update-notes with the row application context', async () => {
      const router = TestBed.inject(Router);
      const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
      const row: ApplicationRow = {
        ...makeSelectedRow('entry-1', 'list-1'),
        applicant: 'William Scott',
        date: '23 Apr 2025',
        fee: 'Yes',
        respondent: 'Ryan Quinn',
        resulted: 'No',
        title: 'Appeal by Case Stated (Civil)',
        status: ApplicationListStatus.CLOSED,
      };

      await component.onUpdateNotesClick(row);

      expect(navSpy).toHaveBeenCalledWith(
        ['/applications-list', 'list-1', 'update-notes', 'entry-1'],
        {
          state: {
            updateNotesApplication: {
              id: 'entry-1',
              applicant: 'William Scott',
              date: '23 Apr 2025',
              fee: 'Yes',
              respondent: 'Ryan Quinn',
              resulted: 'No',
              title: 'Appeal by Case Stated (Civil)',
            },
          },
        },
      );
      expect(component.vm().errorSummary).toEqual([]);
    });

    it('normalises the selected application list status before navigating', async () => {
      const router = TestBed.inject(Router);
      const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
      const row = {
        ...makeSelectedRow('entry-1', 'list-1'),
        status: 'closed',
      };

      bulkActionPreviewMock.mockReturnValueOnce(
        of({
          action: BulkActionType.UPDATE_NOTES,
          limit: 100,
          selectedCount: 1,
          eligibleCount: 1,
          ineligibleCount: 0,
          entryIds: ['entry-1'],
          entries: [makeEntry({ id: 'entry-1', listId: 'list-1' })],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['bulkActionPreview']
        >,
      );

      await component.onUpdateNotesClick(row);

      expect(navSpy).toHaveBeenCalledWith(
        ['/applications-list', 'list-1', 'update-notes', 'entry-1'],
        expect.any(Object),
      );
    });

    it('shows a focused error when the selected application list entry status is not closed', async () => {
      const router = TestBed.inject(Router);
      const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
      const initialAttempt = component.submitAttempt();
      const row = {
        ...makeSelectedRow('entry-1', 'list-1'),
        status: ApplicationListStatus.OPEN,
      };

      await component.onUpdateNotesClick(row);

      expect(navSpy).not.toHaveBeenCalled();
      expect(component.vm().errorSummary).toEqual([
        {
          text: 'Application list entry cannot be updated in its current state. The parent application list is not closed.',
        },
      ]);
      expect(component.submitAttempt()).toBe(initialAttempt + 1);
    });

    it('shows a focused error when the row cannot identify the application list entry', async () => {
      const router = TestBed.inject(Router);
      const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
      const initialAttempt = component.submitAttempt();
      const row = {
        ...makeSelectedRow('', ''),
        status: ApplicationListStatus.CLOSED,
      };

      await component.onUpdateNotesClick(row);

      expect(navSpy).not.toHaveBeenCalled();
      expect(component.vm().errorSummary).toEqual([
        { text: 'Unable to update notes for selected application' },
      ]);
      expect(component.submitAttempt()).toBe(initialAttempt + 1);
    });

    it('only enables update notes for closed rows with entry and list identifiers', () => {
      expect(
        component.canUpdateNotes({
          ...makeSelectedRow('entry-1', 'list-1'),
          status: ApplicationListStatus.CLOSED,
        }),
      ).toBe(true);
      expect(
        component.canUpdateNotes({
          ...makeSelectedRow('entry-1', 'list-1'),
          status: ApplicationListStatus.OPEN,
        }),
      ).toBe(false);
      expect(
        component.canUpdateNotes({
          ...makeSelectedRow('', 'list-1'),
          status: ApplicationListStatus.CLOSED,
        }),
      ).toBe(false);
    });
  });

  describe('onPreviewPrintContinuous', () => {
    const focus = jest.fn();
    const close = jest.fn();
    const setItem = jest.fn();
    const replace = jest.fn();
    const popup = {
      closed: false,
      focus,
      close,
      sessionStorage: { setItem },
      location: { replace },
    } as unknown as Window;
    let open: jest.SpiedFunction<typeof window.open>;

    beforeEach(() => {
      jest.clearAllMocks();
      open = jest.spyOn(window, 'open').mockReturnValue(popup);
      appStateSignal(component).update((state) => ({
        ...state,
        selectedIds: new Set(['entry-1', 'entry-2']),
        selectedRows: [
          makeSelectedRow('entry-1', 'list-a'),
          makeSelectedRow('entry-2', 'list-b'),
        ],
      }));
    });

    afterEach(() => open.mockRestore());

    function clickPreview(): Promise<void> {
      return component.onPreviewPrintContinuous();
    }

    it('opens a fresh popup and writes cross-page IDs before navigation', async () => {
      appStateSignal(component).update((state) => ({
        ...state,
        rows: [makeEntry({ id: 'entry-1', listId: 'list-a' })],
      }));
      fixture.detectChanges();
      const previewButton = [
        ...(
          fixture.nativeElement as HTMLElement
        ).querySelectorAll<HTMLButtonElement>('button[type="button"]'),
      ].find((button) => button.textContent?.includes('Preview print cont'));
      expect(previewButton?.textContent).toMatch(
        /Preview print cont\s*\(opens in a new window\)/,
      );
      const preview = jest.spyOn(component, 'onPreviewPrintContinuous');

      previewButton?.click();
      expect(open).toHaveBeenCalledWith(
        '',
        '_blank',
        expect.stringContaining('popup'),
      );
      expect(focus).toHaveBeenCalledTimes(1);
      expect(replace).not.toHaveBeenCalled();
      await clickPreview();
      await preview.mock.results[0]?.value;
      expect(open).toHaveBeenCalledTimes(1);
      expect(bulkActionPreviewMock).toHaveBeenCalledTimes(1);
      expect(bulkActionPreviewMock).toHaveBeenCalledWith({
        bulkActionPreviewRequestDto: {
          action: BulkActionType.PRINT_CONTINUOUS,
          selection: { selectionType: 'IDS', entryIds: ['entry-1', 'entry-2'] },
        },
      });
      const url = new URL(
        String(replace.mock.lastCall?.[0]),
        window.location.origin,
      );
      const requestId = url.searchParams.get('requestId');
      expect(url.pathname).toBe('/applications/preview');
      expect(requestId).toBeTruthy();
      expect(setItem).toHaveBeenCalledWith(
        APPLICATIONS_PREVIEW_STORAGE,
        JSON.stringify({
          requestId,
          selection: {
            listIds: ['list-a', 'list-b'],
            entryIds: ['entry-1', 'entry-2'],
          },
        }),
      );
      expect(setItem.mock.invocationCallOrder[0]).toBeLessThan(
        replace.mock.invocationCallOrder[0],
      );
      expect(printApplicationListsMock).not.toHaveBeenCalled();
      expect(
        pdfServiceStub.generateContinuousApplicationListsPdf,
      ).not.toHaveBeenCalled();
    });

    it('leaves the first popup alone when opening another preview', async () => {
      await clickPreview();

      const nextPopup = {
        closed: false,
        focus: jest.fn(),
        sessionStorage: { setItem: jest.fn() },
        location: { replace: jest.fn() },
      };
      open.mockReturnValueOnce(nextPopup as unknown as Window);

      const click = clickPreview();
      expect(open).toHaveBeenLastCalledWith(
        '',
        '_blank',
        expect.stringContaining('popup'),
      );
      expect(nextPopup.focus).toHaveBeenCalledTimes(1);
      expect(nextPopup.location.replace).not.toHaveBeenCalled();
      await click;

      expect(nextPopup.sessionStorage.setItem).toHaveBeenCalledTimes(1);
      expect(nextPopup.location.replace).toHaveBeenCalledTimes(1);
      expect(focus).toHaveBeenCalledTimes(1);
      expect(setItem).toHaveBeenCalledTimes(1);
      expect(replace).toHaveBeenCalledTimes(1);
      expect(close).not.toHaveBeenCalled();
    });

    it('resolves the applied filters and exclusions for all matching selections', async () => {
      appStateSignal(component).update((state) => ({
        ...state,
        isFilterSelection: true,
        totalEntries: 3,
        excludedEntryIds: new Set(['excluded']),
        getFilters: { status: ApplicationListStatus.OPEN },
      }));
      await clickPreview();
      expect(bulkActionPreviewMock).toHaveBeenCalledWith({
        bulkActionPreviewRequestDto: {
          action: BulkActionType.PRINT_CONTINUOUS,
          selection: {
            selectionType: 'FILTER',
            filter: { status: ApplicationListStatus.OPEN },
            excludedEntryIds: ['excluded'],
          },
        },
      });
      expect(replace).toHaveBeenCalledTimes(1);
    });

    it('reports a blocked popup before resolving the selection', async () => {
      open.mockReturnValue(null);
      await clickPreview();
      expect(bulkActionPreviewMock).not.toHaveBeenCalled();
      expect(component.vm().errorSummary).toEqual([
        { text: 'Allow popups for this site to preview print cont.' },
      ]);
    });

    it('reports the selection limit and closes the pending popup', async () => {
      bulkActionPreviewMock.mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 413 })),
      );
      await clickPreview();
      expect(component.vm().errorSummary).toEqual([
        {
          text: 'Affected rows exceeds 2000. Please reduce the number of rows selected',
        },
      ]);
      expect(close).toHaveBeenCalledTimes(1);
      expect(setItem).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
    });

    it('closes the pending popup when Applications is destroyed', async () => {
      const click = clickPreview();
      fixture.destroy();
      await click;
      expect(close).toHaveBeenCalledTimes(1);
      expect(setItem).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
    });
  });

  describe('onPrintContinuousClick', () => {
    it('uses the preview response rows before printing', async () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedIds: new Set(['entry-1', 'entry-2']),
        selectedRows: [
          makeSelectedRow('entry-1', 'list-a'),
          makeSelectedRow('entry-2', 'list-b'),
        ],
        totalPages: 2,
        totalEntries: 2,
        pageSize: 10,
        getFilters: { applicantOrganisation: 'Org Ltd' },
      }));

      getEntriesMock.mockReturnValueOnce(
        of({
          content: [
            makeEntry({ id: 'entry-1', listId: 'list-a' }),
            makeEntry({ id: 'entry-2', listId: 'list-b' }),
          ],
          totalPages: 2,
          totalElements: 2,
          number: 0,
        } as unknown as EntryPage) as unknown as ReturnType<
          ApplicationListEntriesApi['getEntries']
        >,
      );

      printApplicationListsMock.mockReturnValue(
        of([
          makePrintDto({
            entries: [
              {
                id: 'entry-1',
                applicant: {},
                applicationCode: '',
                applicationTitle: '',
                applicationWording: '',
              },
            ],
          }),
          makePrintDto({
            entries: [
              {
                id: 'entry-2',
                applicant: {},
                applicationCode: '',
                applicationTitle: '',
                applicationWording: '',
              },
            ],
          }),
        ]),
      );

      await component.onPrintContinuousClick();
      await flushSignalEffects(fixture);

      expect(getEntriesMock).not.toHaveBeenCalled();
      expect(bulkActionPreviewMock).toHaveBeenCalledWith({
        bulkActionPreviewRequestDto: expect.objectContaining({
          action: BulkActionType.PRINT_CONTINUOUS,
          selection: expect.objectContaining({
            selectionType: 'IDS',
            entryIds: ['entry-1', 'entry-2'],
          }),
        }),
      });
      expect(printApplicationListsMock).toHaveBeenCalledWith(
        {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-a', 'list-b'],
            entryIds: ['entry-1', 'entry-2'],
          },
        },
        undefined,
        undefined,
        { transferCache: false },
      );
    });

    it('fetches all selected list ids and generates one continuous PDF', async () => {
      const listADto = makePrintDto({
        courtName: 'Court A',
        entries: [
          {
            id: 'entry-a1',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
          {
            id: 'not-selected',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
          {
            id: 'entry-a2',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
        ],
      });
      const listBDto = makePrintDto({
        courtName: 'Court B',
        entries: [
          {
            id: 'entry-b1',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
          {
            id: 'entry-b2',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
        ],
      });

      appStateSignal(component).update((s) => ({
        ...s,
        selectedRows: [
          makeSelectedRow('entry-a1', 'list-a'),
          makeSelectedRow('entry-a2', 'list-a'),
          makeSelectedRow('entry-b1', 'list-b'),
        ],
      }));

      printApplicationListsMock.mockReturnValue(of([listADto, listBDto]));

      await component.onPrintContinuousClick();
      await flushSignalEffects(fixture);

      expect(printApplicationListsMock).toHaveBeenCalledWith(
        {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-a', 'list-b'],
            entryIds: ['entry-a1', 'entry-a2', 'entry-b1'],
          },
        },
        undefined,
        undefined,
        { transferCache: false },
      );
      expect(
        pdfServiceStub.generateContinuousApplicationListsPdf,
      ).toHaveBeenCalledWith([listADto, listBDto], false);
    });

    it('shows no entries message when the print API returns no entries', async () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedRows: [makeSelectedRow('entry-1', 'list-a')],
      }));
      printApplicationListsMock.mockReturnValue(
        of([
          makePrintDto({
            entries: [],
          }),
        ]),
      );

      await component.onPrintContinuousClick();
      await flushSignalEffects(fixture);

      expect(
        pdfServiceStub.generateContinuousApplicationListsPdf,
      ).not.toHaveBeenCalled();
      expect(component.vm().errorSummary).toEqual([
        { text: APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint },
      ]);
    });

    it('patches a print error when the print API fails', async () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedRows: [makeSelectedRow('entry-1', 'list-a')],
      }));
      printApplicationListsMock.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Server Error',
              error: { detail: 'Print failed' },
            }),
        ),
      );

      await component.onPrintContinuousClick();
      await flushSignalEffects(fixture);

      expect(
        pdfServiceStub.generateContinuousApplicationListsPdf,
      ).not.toHaveBeenCalled();
      expect(component.vm().errorSummary).toEqual([{ text: 'Print failed' }]);
    });

    it('patches a print error when resolving selected rows fails', async () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedIds: new Set(['entry-1', 'entry-2']),
        selectedRows: [makeSelectedRow('entry-1', 'list-a')],
        totalPages: 2,
        totalEntries: 2,
        pageSize: 10,
        getFilters: { applicantOrganisation: 'Org Ltd' },
      }));

      bulkActionPreviewMock.mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Server Error',
              error: { detail: 'Resolve failed' },
            }),
        ),
      );

      await component.onPrintContinuousClick();
      await flushSignalEffects(fixture);

      expect(printApplicationListsMock).not.toHaveBeenCalled();
      expect(component.vm().errorSummary).toEqual([{ text: 'Resolve failed' }]);
    });

    it('patches a generic print error when PDF generation rejects', async () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedRows: [makeSelectedRow('entry-1', 'list-a')],
      }));
      printApplicationListsMock.mockReturnValue(
        of([
          makePrintDto({
            entries: [
              {
                id: 'entry-1',
                applicant: {},
                applicationCode: '',
                applicationTitle: '',
                applicationWording: '',
              },
            ],
          }),
        ]),
      );
      pdfServiceStub.generateContinuousApplicationListsPdf.mockImplementationOnce(
        () => {
          throw new Error('pdf failed');
        },
      );

      await component.onPrintContinuousClick();
      await flushSignalEffects(fixture);

      expect(
        pdfServiceStub.generateContinuousApplicationListsPdf,
      ).toHaveBeenCalledTimes(1);
      expect(component.vm().errorSummary).toEqual([
        { text: APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric },
      ]);
    });
  });

  describe('onPrintPageClick', () => {
    it('fetches all selected list ids and generates one page PDF', async () => {
      const listADto = makePrintDto({
        courtName: 'Court A',
        entries: [
          {
            id: 'entry-a1',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
          {
            id: 'not-selected',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
          {
            id: 'entry-a2',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
        ],
      });
      const listBDto = makePrintDto({
        courtName: 'Court B',
        entries: [
          {
            id: 'entry-b1',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
          {
            id: 'entry-b2',
            applicant: {},
            applicationCode: '',
            applicationTitle: '',
            applicationWording: '',
          },
        ],
      });

      appStateSignal(component).update((s) => ({
        ...s,
        selectedRows: [
          makeSelectedRow('entry-a1', 'list-a'),
          makeSelectedRow('entry-a2', 'list-a'),
          makeSelectedRow('entry-b1', 'list-b'),
        ],
      }));

      printApplicationListsMock.mockReturnValue(of([listADto, listBDto]));

      await component.onPrintPageClick();
      await flushSignalEffects(fixture);

      expect(printApplicationListsMock).toHaveBeenCalledWith(
        {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-a', 'list-b'],
            entryIds: ['entry-a1', 'entry-a2', 'entry-b1'],
          },
        },
        undefined,
        undefined,
        { transferCache: false },
      );
      expect(
        pdfServiceStub.generatePagedApplicationListPdf,
      ).toHaveBeenCalledWith([listADto, listBDto], {
        crestUrl: '/assets/govuk-crest.png',
      });
      expect(
        pdfServiceStub.generateContinuousApplicationListsPdf,
      ).not.toHaveBeenCalled();
    });

    it('shows no entries message when the print API returns no entries', async () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedRows: [makeSelectedRow('entry-1', 'list-a')],
      }));
      printApplicationListsMock.mockReturnValue(
        of([
          makePrintDto({
            entries: [],
          }),
        ]),
      );

      await component.onPrintPageClick();
      await flushSignalEffects(fixture);

      expect(
        pdfServiceStub.generatePagedApplicationListPdf,
      ).not.toHaveBeenCalled();
      expect(component.vm().errorSummary).toEqual([
        { text: APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint },
      ]);
    });

    it('patches a retry print error when page PDF generation rejects', async () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedRows: [makeSelectedRow('entry-1', 'list-a')],
      }));
      printApplicationListsMock.mockReturnValue(
        of([
          makePrintDto({
            entries: [
              {
                id: 'entry-1',
                applicant: {},
                applicationCode: '',
                applicationTitle: '',
                applicationWording: '',
              },
            ],
          }),
        ]),
      );
      pdfServiceStub.generatePagedApplicationListPdf.mockImplementationOnce(
        () => {
          throw new Error('pdf failed');
        },
      );

      await component.onPrintPageClick();
      await flushSignalEffects(fixture);

      expect(
        pdfServiceStub.generatePagedApplicationListPdf,
      ).toHaveBeenCalledTimes(1);
      expect(component.vm().errorSummary).toEqual([
        { text: APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateRetry },
      ]);
    });

    it('keeps loading true until page PDF generation completes', async () => {
      appStateSignal(component).update((s) => ({
        ...s,
        selectedRows: [makeSelectedRow('entry-1', 'list-a')],
      }));
      printApplicationListsMock.mockReturnValue(
        of([
          makePrintDto({
            entries: [
              {
                id: 'entry-1',
                applicant: {},
                applicationCode: '',
                applicationTitle: '',
                applicationWording: '',
              },
            ],
          }),
        ]),
      );

      let resolvePdf: (() => void) | undefined;
      pdfServiceStub.generatePagedApplicationListPdf.mockReturnValueOnce(
        new Promise<void>((resolve) => {
          resolvePdf = resolve;
        }),
      );

      await component.onPrintPageClick();
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();

      expect(component.vm().loading).toBe(true);

      resolvePdf?.();
      await flushSignalEffects(fixture);

      expect(component.vm().loading).toBe(false);
    });
  });

  describe('onResultSelectedClick', () => {
    it('refocuses the same preview error after Print page, but not on ordinary rerenders', async () => {
      bulkActionPreviewMock.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 413 })),
      );
      const initialAttempt = component.submitAttempt();
      await component.onPrintPageClick();
      await flushSignalEffects(fixture);
      const summary = fixture.nativeElement.querySelector(
        '.govuk-error-summary',
      ) as HTMLElement;
      const message = summary.textContent;
      const focusSpy = jest.spyOn(summary, 'focus');
      const scrollSpy = jest.spyOn(summary, 'scrollIntoView');
      const search = fixture.nativeElement.querySelector(
        'button[type="submit"]',
      ) as HTMLButtonElement;
      search.focus();

      await component.onResultSelectedClick();
      await flushSignalEffects(fixture);

      expect(component.submitAttempt()).toBe(initialAttempt + 2);
      expect(summary.textContent).toBe(message);
      expect(focusSpy).toHaveBeenCalledTimes(1);
      expect(scrollSpy).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
      expect(document.activeElement).toBe(summary);

      focusSpy.mockClear();
      scrollSpy.mockClear();
      search.focus();
      await flushSignalEffects(fixture);
      expect(focusSpy).not.toHaveBeenCalled();
      expect(scrollSpy).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(search);
    });

    it('signals a fresh error cycle on each ineligible result action', async () => {
      const initialAttempt = component.submitAttempt();
      await component.onResultSelectedClick();
      await component.onResultSelectedClick();
      expect(component.vm().errorSummary).toEqual([
        { text: 'You can only result open application(s)' },
      ]);
      expect(component.submitAttempt()).toBe(initialAttempt + 2);
    });

    const makeResultRow = (id: string): ApplicationRow => ({
      ...makeSelectedRow(id, `list-${id}`),
      date: '2026-06-12',
      applicant: `Applicant ${id}`,
      respondent: `Respondent ${id}`,
      title: `Title ${id}`,
      status: 'Open',
    });

    it('navigates to result-selected when fewer than 50 open applications are selected', async () => {
      const rows = Array.from({ length: 49 }, (_, index) =>
        makeResultRow(`entry-${index + 1}`),
      );
      const navigateSpy = jest
        .spyOn((component as unknown as { router: Router }).router, 'navigate')
        .mockResolvedValue(true);

      bulkActionPreviewMock.mockReturnValueOnce(
        of({
          action: BulkActionType.RESULT_SELECTED,
          limit: 100,
          selectedCount: rows.length,
          eligibleCount: rows.length,
          ineligibleCount: 0,
          entryIds: rows.map((row) => row.id),
          entries: rows.map((row) =>
            makeEntry({
              id: row.id,
              listId: row.applicationListId,
              date: row.date,
              applicationTitle: row.title,
              status: ApplicationListStatus.OPEN,
            }),
          ),
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['bulkActionPreview']
        >,
      );

      await component.onResultSelectedClick();

      expect(navigateSpy).toHaveBeenCalledWith(
        ['result-selected'],
        expect.objectContaining({
          relativeTo: TestBed.inject(ActivatedRoute),
          state: expect.objectContaining({
            entriesToResult: expect.arrayContaining(
              rows.map((row) => ({
                id: row.id,
                listId: row.applicationListId,
                date: row.date,
                applicant: '',
                respondent: '',
                title: row.title,
              })),
            ),
            ignoredSelected: false,
          }),
        }),
      );
    });

    it('excludes closed and already-resulted applications before navigating to result-selected', async () => {
      const navigateSpy = jest
        .spyOn((component as unknown as { router: Router }).router, 'navigate')
        .mockResolvedValue(true);

      bulkActionPreviewMock.mockReturnValueOnce(
        of({
          action: BulkActionType.RESULT_SELECTED,
          limit: 100,
          selectedCount: 3,
          eligibleCount: 3,
          ineligibleCount: 2,
          entryIds: ['open-entry', 'closed-entry', 'resulted-entry'],
          entries: [
            makeEntry({
              id: 'open-entry',
              listId: 'open-list',
              date: '2026-06-12',
              applicationTitle: 'Open application',
              status: ApplicationListStatus.OPEN,
            }),
            makeEntry({
              id: 'closed-entry',
              listId: 'closed-list',
              date: '2026-06-12',
              applicationTitle: 'Closed application',
              status: ' CLOSED ' as ApplicationListStatus,
            }),
            makeEntry({
              id: 'resulted-entry',
              listId: 'resulted-list',
              date: '2026-06-12',
              applicationTitle: 'Resulted application',
              isResulted: true,
              status: ApplicationListStatus.OPEN,
            }),
          ],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['bulkActionPreview']
        >,
      );

      await component.onResultSelectedClick();

      expect(navigateSpy).toHaveBeenCalledWith(
        ['result-selected'],
        expect.objectContaining({
          state: {
            entriesToResult: [
              {
                id: 'open-entry',
                listId: 'open-list',
                date: '2026-06-12',
                applicant: '',
                respondent: '',
                title: 'Open application',
              },
            ],
            ignoredSelected: true,
          },
        }),
      );
    });

    it('shows an error and does not navigate when every selected application is closed or resulted', async () => {
      const initialAttempt = component.submitAttempt();
      const navigateSpy = jest
        .spyOn((component as unknown as { router: Router }).router, 'navigate')
        .mockResolvedValue(true);

      bulkActionPreviewMock.mockReturnValueOnce(
        of({
          action: BulkActionType.RESULT_SELECTED,
          limit: 100,
          selectedCount: 2,
          eligibleCount: 2,
          ineligibleCount: 0,
          entryIds: ['closed-entry', 'resulted-entry'],
          entries: [
            makeEntry({
              id: 'closed-entry',
              status: ApplicationListStatus.CLOSED,
            }),
            makeEntry({
              id: 'resulted-entry',
              isResulted: true,
              status: ApplicationListStatus.OPEN,
            }),
          ],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['bulkActionPreview']
        >,
      );

      await component.onResultSelectedClick();

      expect(component.vm().errorSummary).toEqual([
        {
          text: 'You can only result open and unresulted application(s)',
        },
      ]);
      expect(component.submitAttempt()).toBe(initialAttempt + 1);
      expect(navigateSpy).not.toHaveBeenCalled();
    });
  });

  describe('date rendering', () => {
    it('renders formatted date in the table instead of raw ISO text', () => {
      appStateSignal(component).update((s) => ({
        ...s,
        rows: [makeEntry({ id: 'row-date', date: '2025-01-09' })],
      }));

      fixture.detectChanges();

      const firstDateCell = fixture.nativeElement.querySelector(
        'tbody tr th.govuk-table__header',
      ) as HTMLElement | null;

      expect(firstDateCell?.textContent?.trim()).toBe('9 Jan 2025');
      expect(firstDateCell?.textContent).not.toContain('2025-01-09');
      expect(
        firstDateCell?.classList.contains('app-sortable-table__cell--nowrap'),
      ).toBe(true);
    });
  });
});
