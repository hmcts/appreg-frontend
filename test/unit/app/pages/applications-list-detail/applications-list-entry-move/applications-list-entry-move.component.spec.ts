import { HttpErrorResponse } from '@angular/common/http';
import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { jest } from '@jest/globals';
import { of, throwError } from 'rxjs';

import { ApplicationsListEntryMoveComponent } from '@components/applications-list-detail/applications-list-entry-move/applications-list-entry-move.component';
import { ApplicationsListEntryMoveState } from '@components/applications-list-detail/applications-list-entry-move/util';
import { ApplicationEntriesResultContext } from '@components/applications-list-entry-detail/util/routing-state-util';
import {
  ApplicationListPage,
  ApplicationListStatus,
  ApplicationListsApi,
  CourtLocationGetSummaryDto,
  CriminalJusticeAreaGetDto,
} from '@openapi';
import * as buildApplicationsListErrorSummaryModule from '@services/applications-list/build-applications-list-error-summary';
import { DEFAULT_STATE } from '@services/applications-list/searchform/application-list-search-form.service';
import { ReferenceDataFacade } from '@services/reference-data.facade';

describe('ApplicationsListEntryMoveComponent', () => {
  let component: ApplicationsListEntryMoveComponent;
  let fixture: ComponentFixture<ApplicationsListEntryMoveComponent>;
  let router: Router;

  const routeStub: Partial<ActivatedRoute> = {
    snapshot: {
      paramMap: convertToParamMap({ id: 'source-list-id' }),
    } as ActivatedRoute['snapshot'],
  };

  const entriesToMove: ApplicationEntriesResultContext[] = [
    {
      id: 'entry-1',
      sequenceNumber: '1',
      applicant: 'A Applicant',
      respondent: 'R Respondent',
      title: 'Case title',
    },
  ];

  const pageContent = [
    {
      id: 'target-list-id',
      date: '2026-03-26',
      time: '10:00',
      location: 'Court 1',
      courtName: 'Court 1',
      description: 'Target list',
      entriesCount: 2,
      status: ApplicationListStatus.OPEN,
      version: 4,
    },
    {
      id: 'dupe-id',
      date: '2026-03-26',
      time: '10:00',
      location: 'Court 1',
      courtName: 'Court 1',
      description: 'Target list',
      entriesCount: 2,
      status: ApplicationListStatus.OPEN,
      version: 4,
    },
  ];

  const applicationListPage: ApplicationListPage = {
    pageNumber: 0,
    pageSize: 10,
    totalElements: pageContent.length,
    totalPages: 2,
    elementsOnPage: pageContent.length,
    content: pageContent,
  };

  const getApplicationListsMock = jest.fn();

  const apiStub: Pick<ApplicationListsApi, 'getApplicationLists'> = {
    getApplicationLists:
      getApplicationListsMock as unknown as ApplicationListsApi['getApplicationLists'],
  };

  const referenceDataLoadError = signal(false);
  const refFacadeStub: Pick<
    ReferenceDataFacade,
    'courtLocations$' | 'cja$' | 'hasPlaceLoadError' | 'refresh'
  > = {
    courtLocations$: of<CourtLocationGetSummaryDto[]>([
      { courtId: 1, locationCode: 'A1', name: 'Alpha Court' },
    ]),
    cja$: of<CriminalJusticeAreaGetDto[]>([
      { code: 'C1', description: 'Area One' },
    ]),
    hasPlaceLoadError: referenceDataLoadError,
    refresh: jest.fn(),
  };

  const flushSignalEffects = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const patchMoveState = (
    patch: Partial<ApplicationsListEntryMoveState>,
  ): void => {
    (
      component as unknown as {
        moveEntryPatch: (
          patch: Partial<ApplicationsListEntryMoveState>,
        ) => void;
      }
    ).moveEntryPatch(patch);
  };

  const setHistoryState = (state: unknown): void => {
    globalThis.history.replaceState(state, '', '/');
  };

  const configureTestingModule = async (
    platformId: 'browser' | 'server' = 'browser',
  ): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [ApplicationsListEntryMoveComponent],
      providers: [
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: platformId },
        { provide: ActivatedRoute, useValue: routeStub },
        { provide: ApplicationListsApi, useValue: apiStub },
        { provide: ReferenceDataFacade, useValue: refFacadeStub },
      ],
    }).compileComponents();
  };

  const createComponent = async ({
    listId = 'source-list-id',
    historyState = { entriesToMove },
  }: {
    listId?: string;
    historyState?: unknown;
  } = {}): Promise<void> => {
    routeStub.snapshot = {
      ...(routeStub.snapshot as ActivatedRoute['snapshot']),
      paramMap: convertToParamMap(listId ? { id: listId } : {}),
    } as ActivatedRoute['snapshot'];

    setHistoryState(historyState);

    fixture = TestBed.createComponent(ApplicationsListEntryMoveComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    referenceDataLoadError.set(false);
    jest.mocked(refFacadeStub.refresh).mockClear();
    getApplicationListsMock.mockReset();
    getApplicationListsMock.mockReturnValue(of(applicationListPage));

    await configureTestingModule();
    await createComponent();
  });

  afterEach(() => {
    setHistoryState({});
    jest.clearAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows a reference data error summary and refreshes after rendering', async () => {
    fixture.destroy();
    referenceDataLoadError.set(true);
    await createComponent();

    expect(refFacadeStub.refresh).toHaveBeenCalledTimes(1);

    expect(fixture.nativeElement.textContent).toContain('There is a problem');
    expect(fixture.nativeElement.textContent).toContain(
      'Failed to load reference data',
    );
  });

  it('creates with move state from the route and browser history', () => {
    expect(component).toBeTruthy();
    expect(component.createListState).toEqual({
      createMoveTargetList: true,
      originalListId: 'source-list-id',
      entriesToMove,
    });
    expect(component.form.getRawValue().status).toBe('open');
    expect(component.storedRecordsVm().submitted).toBe(false);
  });

  it('loads court and cja reference data on init for suggestions', () => {
    const placeState = (
      component as unknown as {
        state: () => {
          courtLocations: CourtLocationGetSummaryDto[];
          cja: CriminalJusticeAreaGetDto[];
        };
      }
    ).state();

    expect(placeState.courtLocations).toEqual([
      { courtId: 1, locationCode: 'A1', name: 'Alpha Court' },
    ]);
    expect(placeState.cja).toEqual([{ code: 'C1', description: 'Area One' }]);
  });

  it('redirects back when the route id is missing', async () => {
    const navigateSpy = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    await createComponent({ listId: '' });

    expect(navigateSpy).toHaveBeenCalledWith(['../'], {
      relativeTo: TestBed.inject(ActivatedRoute),
      replaceUrl: true,
    });
  });

  it('redirects back when no entries were provided to move', async () => {
    const navigateSpy = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    await createComponent({ historyState: {} });

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('#entry-selected-table')).toBeNull();
    expect(
      page.querySelector('a[href="/applications-list/create"]'),
    ).toBeNull();
    expect(page.querySelector('#search')).toBeNull();

    expect(navigateSpy).toHaveBeenCalledWith(['../'], {
      relativeTo: TestBed.inject(ActivatedRoute),
      replaceUrl: true,
    });
  });

  it('does not read browser history state during server-side init', async () => {
    TestBed.resetTestingModule();
    await configureTestingModule('server');

    const navigateSpy = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    await createComponent({ historyState: { entriesToMove } });

    expect(component.createListState).toEqual({
      createMoveTargetList: true,
      originalListId: 'source-list-id',
      entriesToMove: [],
    });
    expect(navigateSpy).toHaveBeenCalledWith(['../'], {
      relativeTo: TestBed.inject(ActivatedRoute),
      replaceUrl: true,
    });
  });

  it('stores validation errors and stops before loading when the form summary is invalid', () => {
    const event = { preventDefault: jest.fn() } as unknown as SubmitEvent;
    jest
      .spyOn(
        buildApplicationsListErrorSummaryModule,
        'buildApplicationsListErrorSummary',
      )
      .mockReturnValueOnce([{ id: 'date', text: 'Enter a valid date' }]);

    component.onSearch(event);

    expect(getApplicationListsMock).not.toHaveBeenCalled();
    expect(component.storedRecordsVm().submitted).toBe(true);
    expect(component.vm().searchErrors).toEqual([
      { id: 'date', text: 'Enter a valid date' },
    ]);
  });

  it('loads application lists and stores the results for a valid search', async () => {
    component.form.patchValue({ description: 'Target' });
    const event = { preventDefault: jest.fn() } as unknown as SubmitEvent;

    component.onSearch(event);
    await flushSignalEffects();

    expect(getApplicationListsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNumber: 0,
        pageSize: 10,
        sort: ['date,desc'],
      }),
      undefined,
      undefined,
      { transferCache: true },
    );
    expect(component.vm().searchDone).toBe(true);
    expect(component.vm().searchErrors).toEqual([]);
    expect(component.storedRecordsVm().submitted).toBe(true);
    expect(component.storedRecordsVm().totalPages).toBe(2);
    expect(component.storedRecordsVm().rows).toEqual([
      {
        id: 'target-list-id',
        date: '2026-03-26',
        time: '10:00',
        location: 'Court 1',
        description: 'Target list',
        entries: 2,
        status: ApplicationListStatus.OPEN,
        deletable: true,
        etag: null,
        rowVersion: '4',
      },
      {
        id: 'dupe-id',
        date: '2026-03-26',
        time: '10:00',
        location: 'Court 1',
        description: 'Target list',
        entries: 2,
        status: ApplicationListStatus.OPEN,
        deletable: true,
        etag: null,
        rowVersion: '4',
      },
    ]);
    expect(component.searchFormState().description).toBe('Target');
  });

  it('excludes the original list from the search results when ids match', async () => {
    getApplicationListsMock.mockReturnValueOnce(
      of({
        ...applicationListPage,
        content: [
          {
            id: 'source-list-id',
            date: '2026-03-26',
            time: '09:00',
            location: 'Court 1',
            courtName: 'Court 1',
            description: 'Original list',
            entriesCount: 1,
            status: ApplicationListStatus.OPEN,
            version: 2,
          },
          {
            id: 'target-list-id',
            date: '2026-03-26',
            time: '10:00',
            location: 'Court 1',
            courtName: 'Court 1',
            description: 'Target list',
            entriesCount: 2,
            status: ApplicationListStatus.OPEN,
            version: 4,
          },
        ],
        totalElements: 2,
        elementsOnPage: 2,
      }),
    );

    component.form.patchValue({ description: 'Target' });
    const event = { preventDefault: jest.fn() } as unknown as SubmitEvent;

    component.onSearch(event);
    await flushSignalEffects();

    expect(component.storedRecordsVm().rows).toEqual([
      {
        id: 'target-list-id',
        date: '2026-03-26',
        time: '10:00',
        location: 'Court 1',
        description: 'Target list',
        entries: 2,
        status: ApplicationListStatus.OPEN,
        deletable: true,
        etag: null,
        rowVersion: '4',
      },
    ]);

    expect(component.storedRecordsVm().rows).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'source-list-id' }),
      ]),
    );
  });

  it('stores API errors for a failed search', async () => {
    getApplicationListsMock.mockReturnValueOnce(
      throwError(
        () => new HttpErrorResponse({ status: 500, statusText: 'boom' }),
      ),
    );
    component.form.patchValue({ description: 'Target' });
    const event = { preventDefault: jest.fn() } as unknown as SubmitEvent;

    component.onSearch(event);
    await flushSignalEffects();

    expect(component.vm().searchDone).toBe(true);
    expect(component.vm().searchErrors).toEqual([
      {
        id: 'search',
        text: 'Http failure response for (unknown url): 500 boom',
      },
    ]);
    expect(component.storedRecordsVm().submitted).toBe(true);
    expect(component.storedRecordsVm().rows).toEqual([]);
    expect(component.storedRecordsVm().totalPages).toBe(0);
  });

  it('navigates to move confirm with the target list and previewed entries when Select is clicked', async () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    component.form.patchValue({ description: 'Target' });
    component.onSearch(new SubmitEvent('submit'));
    await flushSignalEffects();
    const [targetList] = component.storedRecordsVm().rows;
    const page = fixture.nativeElement as HTMLElement;
    const button = page.querySelector<HTMLButtonElement>(
      '#sortable-table tbody button.moj-button-menu__item[type="button"]',
    );
    expect(button?.textContent?.trim()).toBe('Select');
    button?.click();

    expect(navigateSpy).toHaveBeenCalledWith(
      ['/applications-list', 'source-list-id', 'move', 'confirm'],
      {
        queryParams: { targetListId: targetList.id },
        state: {
          entriesToMove,
          targetList,
        },
      },
    );
  });

  it('does not navigate when the target list selection is incomplete', () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    component.onSelect({
      id: '',
      date: '2026-03-26',
      time: '10:00',
      location: 'Court 1',
      description: 'Target list',
      entries: 2,
      status: ApplicationListStatus.OPEN,
      deletable: true,
      etag: null,
      rowVersion: null,
    });

    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('maps known sort keys and preserves unknown ones', () => {
    (
      component as unknown as {
        storedRecordsState: { patch: (patch: { currentPage: number }) => void };
      }
    ).storedRecordsState.patch({ currentPage: 4 });

    component.onSortChange({ key: 'entries', direction: 'asc' });

    expect(component.vm().sortField).toEqual({
      key: 'entriesCount',
      direction: 'asc',
    });
    expect(component.storedRecordsVm().currentPage).toBe(0);

    component.onSortChange({ key: 'customSort', direction: 'desc' });

    expect(component.vm().sortField).toEqual({
      key: 'customSort',
      direction: 'desc',
    });
  });

  it('caches target-list columns and refreshes them when applied filters change', () => {
    patchMoveState({ appliedFilters: { date: '2026-10-02' } });
    const columns = component.columnsLists;
    expect(component.columnsLists).toBe(columns);

    component.form.controls.court.setValue('A1');
    expect(component.columnsLists).toBe(columns);

    patchMoveState({ isLoading: true });
    expect(component.columnsLists).toBe(columns);
    patchMoveState({ isLoading: false });
    expect(component.columnsLists).toBe(columns);

    patchMoveState({ appliedFilters: {} });
    expect(component.columnsLists).not.toBe(columns);
    expect(
      component.columnsLists.find((column) => column.field === 'date'),
    ).not.toEqual(expect.objectContaining({ sortable: false }));
    expect(
      component.columnsLists.find((column) => column.field === 'status'),
    ).toEqual(expect.objectContaining({ sortable: false }));

    patchMoveState({ appliedFilters: { courtLocationCode: 'A1' } });
    expect(
      component.columnsLists.find((column) => column.field === 'location'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(component.columnsLists).toBe(component.columnsLists);
  });

  it('disables status sorting for target lists because only open lists are shown', () => {
    expect(
      component.columnsLists.find((column) => column.field === 'status'),
    ).toEqual(expect.objectContaining({ sortable: false }));
  });

  it('disables target-list sorting for exact applied filters', () => {
    patchMoveState({
      appliedFilters: {
        date: '2026-10-02',
        time: '10:00',
        courtLocationCode: 'A1',
      },
    });

    expect(component.disabledSortColumns()).toEqual([
      'status',
      'date',
      'time',
      'location',
    ]);
    expect(
      component.columnsLists.find((column) => column.field === 'date'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(
      component.columnsLists.find((column) => column.field === 'time'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(
      component.columnsLists.find((column) => column.field === 'location'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(
      component.columnsLists.find((column) => column.field === 'description'),
    ).not.toEqual(expect.objectContaining({ sortable: false }));
  });

  it('keeps target-list sorting enabled for draft exact filters before searching', () => {
    component.form.patchValue({
      date: '2026-10-02',
      court: 'A1',
    });

    expect(component.disabledSortColumns()).toEqual(['status']);
    expect(
      component.columnsLists.find((column) => column.field === 'date'),
    ).not.toEqual(expect.objectContaining({ sortable: false }));
    expect(
      component.columnsLists.find((column) => column.field === 'location'),
    ).not.toEqual(expect.objectContaining({ sortable: false }));
  });

  it('ignores status sort changes for target lists', () => {
    (
      component as unknown as {
        storedRecordsState: { patch: (patch: { currentPage: number }) => void };
      }
    ).storedRecordsState.patch({ currentPage: 4 });

    component.onSortChange({ key: 'status', direction: 'asc' });

    expect(component.vm().sortField).toEqual({
      key: 'date',
      direction: 'desc',
    });
    expect(component.storedRecordsVm().currentPage).toBe(4);
    expect(getApplicationListsMock).not.toHaveBeenCalled();
  });

  it('ignores exact-filter sort changes for target lists', () => {
    (
      component as unknown as {
        storedRecordsState: { patch: (patch: { currentPage: number }) => void };
      }
    ).storedRecordsState.patch({ currentPage: 4 });
    patchMoveState({
      sortField: { key: 'date', direction: 'desc' },
      appliedFilters: { courtLocationCode: 'A1' },
    });

    component.onSortChange({ key: 'location', direction: 'asc' });

    expect(component.vm().sortField).toEqual({
      key: 'date',
      direction: 'desc',
    });
    expect(component.storedRecordsVm().currentPage).toBe(4);
    expect(getApplicationListsMock).not.toHaveBeenCalled();
  });

  it('sorts target lists with applied filters rather than draft form values', async () => {
    patchMoveState({ appliedFilters: { status: ApplicationListStatus.OPEN } });
    component.form.patchValue({ court: 'A1' });

    component.onSortChange({ key: 'entries', direction: 'asc' });
    await flushSignalEffects();

    expect(getApplicationListsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        filter: { status: ApplicationListStatus.OPEN },
      }),
      undefined,
      undefined,
      { transferCache: true },
    );
  });

  it('loads the selected page of results', async () => {
    component.form.patchValue({ description: 'Target' });

    component.onPageChange(3);
    await flushSignalEffects();

    expect(component.storedRecordsVm().currentPage).toBe(3);
    expect(getApplicationListsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNumber: 3,
        pageSize: 10,
      }),
      undefined,
      undefined,
      { transferCache: true },
    );
  });

  it('stores field errors in search state', () => {
    const error = { id: 'search', text: 'Problem' };
    (
      component as unknown as {
        moveEntryPatch: (patch: { searchErrors: (typeof error)[] }) => void;
      }
    ).moveEntryPatch({
      searchErrors: [error],
    });

    expect(component.vm().searchErrors).toEqual([error]);
  });

  it('toggles advanced search state', () => {
    expect(component.searchFormState().isAdvancedSearch).toBe(false);

    component.toggleAdvancedSearch();
    expect(component.searchFormState().isAdvancedSearch).toBe(true);

    component.toggleAdvancedSearch();
    expect(component.searchFormState().isAdvancedSearch).toBe(false);
  });

  it('clears search state, form state, and place search values', () => {
    (
      component as unknown as {
        moveEntryPatch: (patch: {
          searchErrors: { id: string; text: string }[];
        }) => void;
      }
    ).moveEntryPatch({
      searchErrors: [{ id: 'search', text: 'Problem' }],
    });
    component.form.patchValue({
      description: 'Target',
      status: 'closed',
      court: 'CRT',
      location: 'Other',
      cja: 'CJA',
    });
    component.toggleAdvancedSearch();
    component.setCjaSearch('CJA');
    component.setCourthouseSearch('Court');
    (
      component as unknown as {
        patch: (patch: {
          filteredCja: { code: string; description: string }[];
          filteredCourthouses: {
            courtId: number;
            locationCode: string;
            name: string;
          }[];
        }) => void;
      }
    ).patch({
      filteredCja: [{ code: 'CJA', description: 'Area' }],
      filteredCourthouses: [{ courtId: 2, locationCode: 'CRT', name: 'Court' }],
    });

    component.clearSearch();

    expect(component.vm().searchErrors).toEqual([]);
    expect(component.storedRecordsVm().submitted).toBe(false);
    expect(component.storedRecordsVm().rows).toEqual([]);
    expect(component.form.getRawValue()).toEqual({
      date: null,
      time: null,
      description: '',
      status: 'open',
      court: '',
      location: '',
      cja: '',
      hasEntries: null,
    });
    expect(component.searchFormState()).toEqual(DEFAULT_STATE);
    expect(
      (
        component as unknown as {
          state: () => {
            cjaSearch: string;
            courthouseSearch: string;
            filteredCja: unknown[];
            filteredCourthouses: unknown[];
          };
        }
      ).state(),
    ).toMatchObject({
      cjaSearch: '',
      courthouseSearch: '',
      filteredCja: [],
      filteredCourthouses: [],
    });
  });
});
