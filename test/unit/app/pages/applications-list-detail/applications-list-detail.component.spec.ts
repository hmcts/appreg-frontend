import {
  HttpErrorResponse,
  HttpHeaders,
  HttpResponse,
  provideHttpClient,
} from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';

import { ApplicationsListDetail } from '@components/applications-list-detail/applications-list-detail.component';
import { ApplicationsListUpdateComponent } from '@components/applications-list-detail/applications-list-update/applications-list-update.component';
import { ApplicationsListDetailState } from '@components/applications-list-detail/util/applications-list-detail.state';
import {
  getResultCodes,
  joinResultCodes,
  mapEntrySummaryRows,
} from '@components/applications-list-detail/util/map-entry-summary-rows';
import { ErrorItem } from '@components/error-summary/error-summary.component';
import {
  APPLICATIONS_LIST_ERROR_MESSAGES,
  APPLICATIONS_LIST_PREVIEW_STORAGE,
} from '@constants/applications-list/applications-list.constants';
import { IF_MATCH } from '@context/concurrency-context';
import { PdfService } from '@core/services/pdf.service';
import { Row } from '@core-types/table/row.types';
import {
  Applicant,
  ApplicationListEntriesApi,
  ApplicationListGetDetailDto,
  ApplicationListGetPrintDto,
  ApplicationListStatus,
  ApplicationListsApi,
  BulkActionPreviewResponseDto,
  BulkActionSelectionType,
  BulkActionType,
  CourtLocationGetSummaryDto,
  CriminalJusticeAreaGetDto,
  EntryGetSummaryDto,
  EntryPage,
} from '@openapi';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { getProblemText } from '@util/http-error-to-text';
import { MojButtonMenu } from '@util/moj-button-menu';
import { formatPersonName } from '@util/string-helpers';

const flushSignalEffects = async (
  fixture?: ComponentFixture<ApplicationsListDetail>,
): Promise<void> => {
  if (fixture) {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
    return;
  }
  await Promise.resolve();
};

type DetailSignalStateAccessor = {
  detailSignalState: {
    patch: (p: Partial<ApplicationsListDetailState>) => void;
  };
};

type PrintRequestSignalAccessor = {
  printRequest: {
    set: (value: unknown) => void;
  };
};

type PlaceFieldsStatePatch = {
  cjaSearch?: string | null;
  cja?: CriminalJusticeAreaGetDto[];
};

type PlaceFieldsSignalStateAccessor = {
  signalState: { patch: (p: Partial<PlaceFieldsStatePatch>) => void };
};

type PrintHelpersAccessor = {
  handlePrintPage(dto: ApplicationListGetPrintDto): Promise<void>;
  handlePrintContinuous(dto: ApplicationListGetPrintDto): Promise<void>;
};

type BulkPreviewAccessor = {
  getBulkPreview(
    action: BulkActionType,
  ): Promise<BulkActionPreviewResponseDto | null>;
};

describe('ApplicationsListDetail', () => {
  let fixture: ComponentFixture<ApplicationsListDetail>;
  let component: ApplicationsListDetail;

  const apiStub: jest.Mocked<
    Pick<
      ApplicationListsApi,
      'getApplicationList' | 'updateApplicationList' | 'printApplicationLists'
    >
  > = {
    getApplicationList: jest.fn(),
    updateApplicationList: jest.fn(),
    printApplicationLists: jest.fn(),
  };

  const entriesApiStub: jest.Mocked<
    Pick<
      ApplicationListEntriesApi,
      | 'getApplicationListEntries'
      | 'getBulkResultApplicationListEntriesByJobId'
      | 'applicationListEntryBulkActionPreview'
    >
  > = {
    getApplicationListEntries: jest.fn(),
    getBulkResultApplicationListEntriesByJobId: jest.fn(),
    applicationListEntryBulkActionPreview: jest.fn(),
  };

  const menuStub: jest.Mocked<Pick<MojButtonMenu, 'initAll'>> = {
    initAll: jest.fn(),
  };

  const pdfStub: jest.Mocked<
    Pick<
      PdfService,
      | 'generatePagedApplicationListPdf'
      | 'generateContinuousApplicationListsPdf'
    >
  > = {
    generatePagedApplicationListPdf: jest.fn(),
    generateContinuousApplicationListsPdf: jest.fn(),
  };

  const courts$ = new BehaviorSubject<CourtLocationGetSummaryDto[]>([]);
  const currentCourtLocations = signal<CourtLocationGetSummaryDto[]>([]);
  const courtLocationsLoaded = signal(false);
  const referenceDataLoadError = signal(false);
  const refFacadeStub: Pick<
    ReferenceDataFacade,
    | 'courtLocations$'
    | 'courtLocations'
    | 'courtLocationsLoaded'
    | 'cja$'
    | 'hasPlaceLoadError'
    | 'refresh'
  > = {
    courtLocations$: courts$,
    courtLocations: currentCourtLocations,
    courtLocationsLoaded,
    cja$: of([] as CriminalJusticeAreaGetDto[]),
    hasPlaceLoadError: referenceDataLoadError,
    refresh: jest.fn(),
  };

  let historyStateSpy: jest.SpyInstance;

  const vm = () => component.vm();

  const patchDetailState = (p: Partial<ApplicationsListDetailState>): void => {
    (component as unknown as DetailSignalStateAccessor).detailSignalState.patch(
      p,
    );
  };

  const patchPlaceFieldsState = (p: Partial<PlaceFieldsStatePatch>): void => {
    (component as unknown as PlaceFieldsSignalStateAccessor).signalState.patch(
      p,
    );
  };

  beforeEach(async () => {
    courts$.next([]);
    currentCourtLocations.set([]);
    courtLocationsLoaded.set(false);
    referenceDataLoadError.set(false);
    jest.mocked(refFacadeStub.refresh).mockClear();
    const row = {
      id: 'id-1',
      location: 'LOC1',
      description: '',
      status: 'OPEN' as const,
    };

    historyStateSpy = jest
      .spyOn(globalThis.history, 'state', 'get')
      .mockReturnValue({ row });

    const dto = {
      entriesCount: 0,
      status: ApplicationListStatus.OPEN,
    } as unknown as ApplicationListGetDetailDto;

    apiStub.getApplicationList.mockReturnValue(
      of(
        new HttpResponse<ApplicationListGetDetailDto>({
          status: 200,
          body: dto,
          headers: new HttpHeaders({ ETag: '"etag-v1"' }),
        }),
      ),
    );

    apiStub.printApplicationLists.mockReturnValue(
      of([
        { entries: [{ id: 'entry-1' }, { id: 'entry-2' }] },
      ] as ApplicationListGetPrintDto[]) as unknown as ReturnType<
        ApplicationListsApi['printApplicationLists']
      >,
    );

    const respondent: Applicant = {
      organisation: {
        name: 'Acme',
        contactDetails: {
          addressLine1: '123 Street',
          addressLine2: null,
          addressLine3: null,
          addressLine4: null,
          addressLine5: null,
          postcode: 'AB12 3CD',
          phone: null,
          mobile: null,
          email: null,
        },
      },
    };

    const entry: EntryGetSummaryDto = {
      id: 'abc',
      sequenceNumber: 7,
      accountNumber: '',
      applicant: undefined,
      respondent,
      applicationTitle: 'Land Registry Appeal',
      isFeeRequired: true,
      isResulted: false,
      status: ApplicationListStatus.OPEN,
    };

    const entriesPage: EntryPage = {
      pageNumber: 1,
      pageSize: 10,
      totalElements: 1,
      totalPages: 1,
      first: true,
      last: true,
      elementsOnPage: 1,
      sort: { orders: [] },
      content: [entry],
    };

    entriesApiStub.getApplicationListEntries.mockReturnValue(
      of(
        new HttpResponse<EntryPage>({
          status: 200,
          body: entriesPage,
          headers: new HttpHeaders(),
        }),
      ),
    );

    await TestBed.configureTestingModule({
      imports: [ApplicationsListDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: ApplicationListsApi, useValue: apiStub },
        { provide: ApplicationListEntriesApi, useValue: entriesApiStub },
        { provide: MojButtonMenu, useValue: menuStub },
        { provide: PdfService, useValue: pdfStub },
        { provide: ReferenceDataFacade, useValue: refFacadeStub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ApplicationsListDetail);
    component = fixture.componentInstance;

    fixture.detectChanges();
    await flushSignalEffects(fixture);
  });

  afterEach(() => {
    historyStateSpy?.mockRestore();
    jest.clearAllMocks();
  });

  it.each([true, false])(
    'retains the saved court when reference data loads first: %s',
    async (referenceFirst) => {
      const active = {
        locationCode: 'ACTIVE',
        name: 'Active court',
        courtId: 99,
      };
      const dto = {
        id: 'id-1',
        date: '2026-03-01',
        time: '09:30:00',
        description: 'Morning list',
        status: ApplicationListStatus.OPEN,
        courtCode: 'ENDED',
        courtId: 42,
        courtName: 'Saved court',
        version: 1,
      } as ApplicationListGetDetailDto;
      if (referenceFirst) {
        courts$.next([active]);
      }
      component['prefillFromApi'](dto);
      if (!referenceFirst) {
        courts$.next([active]);
      }
      courts$.next([active]); // A later refresh must preserve the saved court too.
      expect(
        component.placeState().courtLocations.map((c) => c.locationCode),
      ).toEqual(['ENDED', 'ACTIVE']);
      expect(component.placeState().courtLocations[0].courtId).toBe(
        dto.courtId,
      );
      expect(component.placeState().courthouseSearch).toBe(
        'ENDED - Saved court',
      );
      component.setCourthouseSearch('Saved');
      component.onCourthouseInputChange();
      component.selectCourthouse(component.placeState().filteredCourthouses[0]);
      component.form.patchValue({ description: 'Updated description' });
      await flushSignalEffects(fixture);
      const update = fixture.debugElement.query(
        By.directive(ApplicationsListUpdateComponent),
      ).componentInstance as ApplicationsListUpdateComponent;
      component.id = dto.id;
      apiStub.updateApplicationList.mockReturnValueOnce(
        of(
          new HttpResponse({
            body: { ...dto, description: 'Updated description' },
          }),
        ),
      );
      update.onUpdate();
      await flushSignalEffects(fixture);
      expect(apiStub.updateApplicationList).toHaveBeenCalledWith(
        {
          listId: dto.id,
          applicationListUpdateDto: expect.objectContaining({
            courtLocationCode: 'ENDED',
            courtId: 42,
            description: 'Updated description',
          }),
        },
        'response',
        false,
        expect.any(Object),
      );
      expect(
        apiStub.updateApplicationList.mock.calls[0][3]?.context?.get(IF_MATCH),
      ).toBe('"etag-v1"');
      expect(component.originalListDetail?.court).toBe('ENDED');
      expect(vm().updateDone).toBe(true);
      expect(component.form.controls.court.errors).toBeNull();

      component.selectCourthouse({
        courtId: 100,
        locationCode: 'UNKNOWN',
        name: 'Unknown court',
      });
      component.form.updateValueAndValidity();
      expect(component.form.controls.court.hasError('courtNotFound')).toBe(
        true,
      );
      update.onUpdate();
      await flushSignalEffects(fixture);
      expect(apiStub.updateApplicationList).toHaveBeenCalledTimes(1);
      component.selectCourthouse(active);
      component.form.updateValueAndValidity();
      expect(component.form.controls.court.errors).toBeNull();
      apiStub.updateApplicationList.mockReturnValueOnce(
        of(new HttpResponse<ApplicationListGetDetailDto>({ status: 204 })),
      );
      update.onUpdate();
      await flushSignalEffects(fixture);
      expect(component.originalListDetail?.court).toBe('ACTIVE');
      expect(component.placeState().courtLocations).toEqual([active]);
      courts$.next([]);
      expect(component.placeState().courtLocations).toEqual([active]);
    },
  );

  it('keeps saved details and ID when a current courthouse reuses the code', async () => {
    const saved = {
      id: 'id-1',
      date: '2026-03-01',
      time: '09:30:00',
      description: 'Morning list',
      status: ApplicationListStatus.OPEN,
      courtCode: 'SAME',
      courtId: 42,
      courtName: 'Historical court',
      version: 1,
    } as ApplicationListGetDetailDto;
    courts$.next([
      { locationCode: 'SAME', courtId: 43, name: 'Current court' },
    ]);
    currentCourtLocations.set([
      { locationCode: 'SAME', courtId: 43, name: 'Current court' },
    ]);
    courtLocationsLoaded.set(true);
    component['prefillFromApi'](saved);
    courts$.next([
      { locationCode: 'SAME', courtId: 43, name: 'Current court' },
    ]);
    expect(component.placeState().courthouseSearch).toBe(
      'SAME - Historical court',
    );
    expect(
      component.placeState().courtLocations.map((court) => court.courtId),
    ).toEqual([42, 43]);
    await flushSignalEffects(fixture);
    expect(
      fixture.nativeElement.querySelector('app-alert[alerttype="information"]')
        ?.textContent,
    ).toContain('SAME');

    component.form.patchValue({ description: 'Updated description' });
    await flushSignalEffects(fixture);
    const update = fixture.debugElement.query(
      By.directive(ApplicationsListUpdateComponent),
    ).componentInstance as ApplicationsListUpdateComponent;
    apiStub.updateApplicationList.mockReturnValue(
      of(new HttpResponse<ApplicationListGetDetailDto>({ status: 204 })),
    );
    update.onUpdate();
    await flushSignalEffects(fixture);
    expect(
      apiStub.updateApplicationList.mock.calls.at(-1)?.[0]
        .applicationListUpdateDto,
    ).toEqual(
      expect.objectContaining({ courtLocationCode: 'SAME', courtId: 42 }),
    );

    component.selectCourthouse(component.placeState().courtLocations[1]);
    courts$.next([
      { locationCode: 'SAME', courtId: 43, name: 'Current court' },
    ]);
    expect(component.placeState().courthouseSearch).toBe(
      'SAME - Current court',
    );
    expect(component.selectedCourtId()).toBe(43);
    await flushSignalEffects(fixture);
    update.onUpdate();
    await flushSignalEffects(fixture);
    expect(
      apiStub.updateApplicationList.mock.calls.at(-1)?.[0]
        .applicationListUpdateDto,
    ).toEqual(
      expect.objectContaining({ courtLocationCode: 'SAME', courtId: 43 }),
    );
  });

  it('shows unavailable saved details without using a current code match', () => {
    courts$.next([
      { locationCode: 'SAME', courtId: 43, name: 'Current court' },
    ]);
    component['prefillFromApi']({
      id: 'id-1',
      date: '2026-03-01',
      time: '09:30:00',
      description: 'Morning list',
      status: ApplicationListStatus.OPEN,
      courtCode: 'SAME',
      courtId: 42,
      version: 1,
    });

    expect(component.placeState().courthouseSearch).toBe(
      'SAME - Court details unavailable',
    );
    expect(component.placeState().courtLocations[0].courtId).toBe(42);
  });

  it('keeps a historical saved court without an ID valid for unrelated edits', async () => {
    component['prefillFromApi']({
      id: 'id-1',
      date: '2026-03-01',
      time: '09:30:00',
      description: 'Morning list',
      status: ApplicationListStatus.OPEN,
      courtCode: 'ENDED',
      courtName: 'Saved court',
      version: 1,
    });

    expect(component.placeState().courthouseSearch).toBe('ENDED - Saved court');
    expect(component.placeState().courtLocations).toEqual([]);
    expect(component.selectedCourtId()).toBeUndefined();
    component.form.patchValue({ description: 'Updated description' });
    component.form.updateValueAndValidity();
    expect(component.form.controls.court.errors).toBeNull();

    component.id = 'id-1';
    apiStub.updateApplicationList.mockReturnValueOnce(
      of(new HttpResponse<ApplicationListGetDetailDto>({ status: 204 })),
    );
    await flushSignalEffects(fixture);
    const update = fixture.debugElement.query(
      By.directive(ApplicationsListUpdateComponent),
    ).componentInstance as ApplicationsListUpdateComponent;
    update.onUpdate();
    await flushSignalEffects(fixture);
    expect(
      apiStub.updateApplicationList.mock.calls.at(-1)?.[0]
        .applicationListUpdateDto,
    ).toEqual(
      expect.objectContaining({
        courtLocationCode: 'ENDED',
        description: 'Updated description',
      }),
    );
    expect(
      apiStub.updateApplicationList.mock.calls.at(-1)?.[0]
        .applicationListUpdateDto,
    ).not.toHaveProperty('courtId');
  });

  it('creates', () => {
    expect(component).toBeTruthy();
  });

  it('shows a reference data error summary and refreshes after rendering', async () => {
    fixture.destroy();
    referenceDataLoadError.set(true);
    fixture = TestBed.createComponent(ApplicationsListDetail);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await flushSignalEffects(fixture);

    expect(refFacadeStub.refresh).toHaveBeenCalledTimes(1);

    expect(fixture.nativeElement.textContent).toContain('There is a problem');
    expect(fixture.nativeElement.textContent).toContain(
      'Failed to load reference data',
    );
  });

  describe('selection caption', () => {
    const caption = (): HTMLElement =>
      fixture.nativeElement.querySelector('#sortable-Lists');
    const captionText = (): string =>
      caption()
        .querySelector('.table-caption__text')!
        .textContent.replace(/\s+/g, ' ')
        .trim();
    const clearButton = (): HTMLButtonElement =>
      caption().querySelector('button.govuk-button--secondary')!;

    it('shows the total at zero and keeps Clear selections enabled', () => {
      expect(captionText()).toBe('Entries (0 of 1 selected)');
      expect(clearButton().textContent.trim()).toBe('Clear selections');
      expect(clearButton().disabled).toBe(false);
      clearButton().click();
      fixture.detectChanges();
      expect(captionText()).toBe('Entries (0 of 1 selected)');
      expect(component.canUseBulkActions).toBe(false);
    });

    it('counts selections across pages and updates when deselected', () => {
      jest.spyOn(component, 'loadListDetailsInfo').mockImplementation(() => {});
      patchDetailState({ totalEntries: 40, totalPages: 2 });
      component.onSelectedIdsChange(new Set(['abc']));
      component.onPageChange(2);
      component.onSelectedIdsChange(new Set(['abc', 'other-page-entry']));
      fixture.detectChanges();
      expect(captionText()).toBe('Entries (2 of 40 selected)');
      component.onSelectedIdsChange(new Set(['other-page-entry']));
      fixture.detectChanges();
      expect(captionText()).toBe('Entries (1 of 40 selected)');
      expect(caption().querySelector('[aria-live="polite"]')).not.toBeNull();
    });

    it('counts all filtered matches minus exclusions and clears every selection', () => {
      patchDetailState({ totalEntries: 4 });
      component.onSelectAllMatchingClick();
      fixture.detectChanges();
      expect(captionText()).toBe('Entries (4 of 4 selected)');
      component.onSelectedIdsChange(new Set());
      fixture.detectChanges();
      expect(captionText()).toBe('Entries (3 of 4 selected)');
      clearButton().click();
      fixture.detectChanges();
      expect(captionText()).toBe('Entries (0 of 4 selected)');
      expect(vm().selectedIds.size).toBe(0);
      expect(vm().selectedRows).toEqual([]);
      expect(vm().excludedEntryIds.size).toBe(0);
      expect(vm().isFilterSelection).toBe(false);
      expect(vm().allMatchingSelected).toBe(false);
      expect(component.canUseBulkActions).toBe(false);
      expect(component.tableSelectedIds().size).toBe(0);
    });

    it('resets selection and updates the total when filters change', () => {
      component.onSelectAllMatchingClick();
      fixture.detectChanges();
      expect(captionText()).toBe('Entries (1 of 1 selected)');
      component.onSearchStarted({ applicantName: 'New' });
      component.onSearchResult({
        rows: [{ id: 'filtered-entry' }],
        totalEntries: 3,
        totalPages: 1,
        reqFilter: { applicantName: 'New' },
        errors: [],
      });
      fixture.detectChanges();
      expect(captionText()).toBe('Entries (0 of 3 selected)');
      expect(clearButton().disabled).toBe(false);
    });
  });

  describe('closed-list permissions', () => {
    const loadStatus = async (status: ApplicationListStatus) => {
      apiStub.getApplicationList.mockReturnValueOnce(
        of(
          new HttpResponse<ApplicationListGetDetailDto>({
            body: {
              id: 'id-1',
              status,
              courtCode: 'ABC',
              courtName: 'Court',
              description: 'Saved details',
            } as ApplicationListGetDetailDto,
          }),
        ),
      );
      component.loadListDetailsInfo();
      await flushSignalEffects(fixture);
    };

    it('hides mutations but preserves selection, printing and entry access', async () => {
      await loadStatus(ApplicationListStatus.CLOSED);
      patchDetailState({ selectedIds: new Set(['abc']), bulkUploadDone: true });
      component.bulkUploadFeeUpdateAvailable.set(true);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      expect(component.canModifyList()).toBe(false);
      expect(component.form.disabled).toBe(true);
      expect(component.listRow?.status).toBe(ApplicationListStatus.CLOSED);
      const text = root.textContent ?? '';
      for (const action of [
        'Create application',
        'Bulk upload',
        'Result selected',
        'Move entries',
        'Update officials',
        'Update fee details',
        'Close list',
        'Delete list',
      ]) {
        expect(
          [...root.querySelectorAll('a,button')].some(
            (el) => el.textContent?.trim() === action,
          ),
        ).toBe(false);
      }
      expect(text).toContain('Print continuous');
      expect(text).toContain('Print page');
      const previewButton = [
        ...root.querySelectorAll('button[type="button"]'),
      ].find((button) => button.textContent?.includes('Preview print cont'));
      expect(previewButton?.textContent).toMatch(
        /Preview print cont\s*\(opens in a new window\)/,
      );
      expect(root.querySelector('input[type="checkbox"]')).not.toBeNull();
      expect(root.querySelector('button[type="submit"]')).toBeNull();
      expect(root.querySelector('a[href$="create-entry"]')).toBeNull();
      expect(text).not.toContain('Click here to update fee details');

      const navigate = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      const scroll = jest
        .spyOn(window, 'scrollTo')
        .mockImplementation(() => undefined);
      await component.openUpdate({ id: 'abc' });
      expect(navigate).toHaveBeenCalledWith([
        '/applications-list',
        'id-1',
        'update-notes',
        'abc',
      ]);
      expect(scroll).toHaveBeenCalledWith(0, 0);
      scroll.mockRestore();
    });

    it('does not call previews, updates or delete navigation from closed-list mutation handlers', async () => {
      await loadStatus(ApplicationListStatus.CLOSED);
      const navigate = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      navigate.mockClear();
      entriesApiStub.applicationListEntryBulkActionPreview.mockClear();
      await component.onUpdateOfficialsButtonClick();
      await component.onResultButtonClick();
      await component.onUpdateFeeButtonClick();
      await component.onMoveButtonClick();
      await component.onBulkUploadBannerClick();
      await component.onDeleteButtonClick({ id: 'abc' });
      component.setUpdateRequestFn({
        id: 'id-1',
        etag: null,
        payload: {
          date: '2026-10-07',
          time: '10:00',
          description: 'Update',
          status: ApplicationListStatus.OPEN,
        },
      });
      await flushSignalEffects(fixture);
      expect(
        entriesApiStub.applicationListEntryBulkActionPreview,
      ).not.toHaveBeenCalled();
      expect(apiStub.updateApplicationList).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
      component.setUpdateRequestFn(null);
    });

    it('does not offer creation for an empty closed list', async () => {
      await loadStatus(ApplicationListStatus.CLOSED);
      patchDetailState({ rows: [] });
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      expect(root.textContent).toContain('No lists entries found');
      expect(root.querySelector('a[href$="create-entry"]')).toBeNull();
    });

    it('locks stale navigation data until authoritative status is loaded', async () => {
      const response = new Subject<HttpResponse<ApplicationListGetDetailDto>>();
      apiStub.getApplicationList.mockReturnValueOnce(response);
      const pendingFixture = TestBed.createComponent(ApplicationsListDetail);
      pendingFixture.detectChanges();
      expect(pendingFixture.componentInstance.canModifyList()).toBe(false);
      expect(
        pendingFixture.nativeElement.querySelector('a[href$="create-entry"]'),
      ).toBeNull();
      response.next(
        new HttpResponse({
          body: {
            status: ApplicationListStatus.CLOSED,
          } as ApplicationListGetDetailDto,
        }),
      );
      await flushSignalEffects(pendingFixture);
      expect(pendingFixture.componentInstance.canModifyList()).toBe(false);
      pendingFixture.destroy();
      response.complete();
    });

    it('keeps open-list edits on refresh but refreshes status and details when closed', async () => {
      component.form.controls.description.setValue('Unsaved edit');
      await loadStatus(ApplicationListStatus.OPEN);
      expect(component.form.controls.description.value).toBe('Unsaved edit');
      await loadStatus(ApplicationListStatus.CLOSED);
      expect(component.form.controls.description.value).toBe('Saved details');
      expect(component.form.disabled).toBe(true);
      await loadStatus(ApplicationListStatus.OPEN);
      expect(component.form.controls.description.enabled).toBe(true);
      expect(component.form.controls.court.enabled).toBe(true);
      expect(component.form.controls.location.disabled).toBe(true);
    });

    it('locks the form and hides mutations when the API returns no list details', async () => {
      apiStub.getApplicationList.mockReturnValueOnce(
        of(new HttpResponse<ApplicationListGetDetailDto>({ body: null })),
      );
      component.loadListDetailsInfo();
      await flushSignalEffects(fixture);
      expect(component.canModifyList()).toBe(false);
      expect(component.form.disabled).toBe(true);
      expect(
        fixture.nativeElement.querySelector('a[href$="create-entry"]'),
      ).toBeNull();
      expect(vm().errorSummary).toEqual([
        { text: 'No data returned from server.' },
      ]);
    });

    it('keeps mutations unavailable when list loading fails', async () => {
      apiStub.getApplicationList.mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );
      component.loadListDetailsInfo();
      await flushSignalEffects(fixture);
      expect(component.canModifyList()).toBe(false);
      expect(
        fixture.nativeElement.querySelector('a[href$="create-entry"]'),
      ).toBeNull();
      const navigate = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      navigate.mockClear();
      await component.openUpdate({ id: 'abc' });
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  it('passes the original list detail to the update component', () => {
    const updateComponent = fixture.debugElement.query(
      By.directive(ApplicationsListUpdateComponent),
    ).componentInstance as ApplicationsListUpdateComponent;

    expect(updateComponent.originalListDetails()).toBe(
      component.originalListDetail,
    );
  });

  it('renders tabs with correct selection', () => {
    const appsTab = fixture.debugElement.query(By.css('#tab_applications'));
    const detailsTab = fixture.debugElement.query(By.css('#tab_list-details'));

    expect(appsTab).toBeTruthy();
    expect(detailsTab).toBeTruthy();

    expect(detailsTab.nativeElement.getAttribute('aria-selected')).toBe(
      'false',
    );
  });

  it('keeps bulk upload success focus when the empty entries banner renders', async () => {
    patchDetailState({
      bulkUploadDone: true,
      bulkUploadBannerText: '1 application imported successfully.',
      rows: [],
      isLoading: false,
    });
    await flushSignalEffects(fixture);
    await new Promise((resolve) => setTimeout(resolve, 0));

    const success = fixture.debugElement.query(
      By.css('app-success-banner [role="alert"]'),
    );
    const emptyEntries = fixture.debugElement.query(
      By.css('app-notification-banner'),
    );
    expect(emptyEntries).toBeTruthy();
    expect(emptyEntries.componentInstance.autoFocus()).toBe(false);
    expect(document.activeElement).toBe(success.nativeElement);
  });

  it('shows success banner when updateDone is true', async () => {
    patchDetailState({ updateDone: true });
    await flushSignalEffects(fixture);

    expect(
      fixture.debugElement.query(By.css('app-success-banner')),
    ).toBeTruthy();
  });

  it('syncs original list details from form values after a successful update without a response body', async () => {
    component.form.patchValue({
      description: 'Updated list description',
      duration: { hours: 2, minutes: 30 },
    });
    apiStub.updateApplicationList.mockReturnValueOnce(
      of(
        new HttpResponse<ApplicationListGetDetailDto>({
          status: 204,
          headers: new HttpHeaders({ ETag: '"etag-v2"' }),
        }),
      ),
    );

    component['updateRequest'].set({
      id: 'id-1',
      payload: {
        date: '2026-03-01',
        time: '09:30',
        description: 'Updated list description',
        status: ApplicationListStatus.OPEN,
      },
      etag: '"etag-v1"',
    });
    await flushSignalEffects(fixture);

    expect(component.originalListDetail).toEqual(component.form.getRawValue());
    expect(component.originalListDetail).toMatchObject({
      description: 'Updated list description',
      duration: { hours: 2, minutes: 30 },
    });
  });

  it('shows the application deleted banner when deleteDone is true', async () => {
    patchDetailState({ deleteDone: true });
    await flushSignalEffects(fixture);

    const banner = fixture.debugElement.query(By.css('app-success-banner'));

    expect(banner).toBeTruthy();
    expect(banner.componentInstance.heading()).toBe('Application deleted');
    expect(banner.componentInstance.linkText()).toBe(
      'Application has been successfully deleted',
    );
  });

  it('shows error summary when errorSummary has items', async () => {
    patchDetailState({
      errorSummary: [{ href: '#x', text: 'Error' }],
      updateInvalid: true,
      errorHint: 'There is a problem',
    });

    await flushSignalEffects(fixture);

    expect(
      fixture.debugElement.query(By.css('app-error-summary')),
    ).toBeTruthy();
  });

  it('disables Other location when Court is chosen (PlaceFieldsBase disabler)', () => {
    component.form.controls.court.setValue('LOC123');
    fixture.detectChanges();

    expect(component.form.controls.location.disabled).toBe(true);

    const otherLoc = fixture.debugElement.query(
      By.css('app-text-input[formControlName="location"]'),
    );
    if (otherLoc?.componentInstance) {
      expect(otherLoc.componentInstance.disabledState?.()).toBe(true);
    }
  });

  it('resetErrorSummary patches detailSignalState with default values', () => {
    const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');

    component['resetErrorSummary']();

    expect(patchSpy).toHaveBeenCalledWith({
      errorSummary: [],
      errorHint: '',
      preserveErrorSummaryOnLoad: false,
      updateInvalid: false,
    });
  });

  describe('mapEntrySummaryRows', () => {
    it('maps the API shape into selected rows', () => {
      const dto = [
        {
          id: 'entry-1',
          sequenceNumber: 42,
          accountNumber: 'ACC-123',
          applicant: {
            organisation: {
              name: 'Applicant Org',
              contactDetails: {
                postcode: 'AA1 1AA',
              },
            },
          },
          respondent: {
            organisation: {
              name: 'Respondent Org',
              contactDetails: {
                postcode: 'BB2 2BB',
              },
            },
          },
          applicationTitle: 'Some application title',
          isFeeRequired: true,
          resulted: [
            {
              resultCode: 'COST',
              title: 'Costs granted',
            },
          ],
        },
      ] as unknown as EntryGetSummaryDto[];

      const result = mapEntrySummaryRows(dto);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 'entry-1',
        sequenceNumber: 42,
        accountNumber: 'ACC-123',
        applicant: 'Applicant Org',
        respondent: 'Respondent Org',
        postCode: 'BB2 2BB',
        title: 'Some application title',
        feeReq: 'Yes',
        resulted: 'COST',
      });
    });

    it('uses person names when person data exists', () => {
      const dto = [
        {
          id: 'entry-2',
          sequenceNumber: 7,
          accountNumber: null,
          applicant: {
            person: {
              name: {
                lastName: 'Brown',
                firstName: 'Alex',
                middleName: 'J',
                title: 'Mr',
              },
            },
          },
          respondent: {
            person: {
              name: {
                lastName: 'Green',
                firstName: 'Sam',
                title: null,
              },
              contactDetails: {
                postcode: 'CC3 3CC',
              },
            },
          },
          applicationTitle: 'Another title',
          isFeeRequired: false,
          resulted: [
            {
              resultCode: 'COST',
              title: 'Costs granted',
            },
          ],
        },
      ] as unknown as EntryGetSummaryDto[];

      const result = mapEntrySummaryRows(dto);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 'entry-2',
        sequenceNumber: 7,
        accountNumber: '',
        applicant: 'Alex Brown',
        respondent: 'Sam Green',
        postCode: 'CC3 3CC',
        title: 'Another title',
        feeReq: 'No',
        resulted: 'COST',
      });
    });
  });

  describe('result code helpers', () => {
    it('getResultCodes returns all codes when resulted is a string array', () => {
      const entry = {
        id: 'entry-1',
        applicationTitle: 'Title',
        isFeeRequired: false,
        isResulted: true,
        status: ApplicationListStatus.OPEN,
        resulted: ['COST', 'ADJ'],
      } as unknown as EntryGetSummaryDto;

      expect(getResultCodes(entry)).toEqual(['COST', 'ADJ']);
    });

    it('getResultCodes returns all codes when resulted is an object array', () => {
      const entry = {
        id: 'entry-1b',
        applicationTitle: 'Title',
        isFeeRequired: false,
        isResulted: true,
        status: ApplicationListStatus.OPEN,
        resulted: [
          { resultCode: 'COST', title: 'Costs granted' },
          { resultCode: 'ADJ', title: 'Adjourned' },
        ],
      } as unknown as EntryGetSummaryDto;

      expect(getResultCodes(entry)).toEqual(['COST', 'ADJ']);
    });

    it('getResultCodes returns a single-item array for the legacy result object shape', () => {
      const entry = {
        id: 'entry-2',
        applicationTitle: 'Title',
        isFeeRequired: false,
        isResulted: true,
        status: ApplicationListStatus.OPEN,
        resulted: [
          {
            resultCode: 'COST',
            title: 'Costs granted',
          },
        ],
      } as unknown as EntryGetSummaryDto;

      expect(getResultCodes(entry)).toEqual(['COST']);
    });

    it('getResultCodes returns an empty array when no result code is present', () => {
      const entry = {
        id: 'entry-3',
        applicationTitle: 'Title',
        isFeeRequired: false,
        isResulted: false,
        status: ApplicationListStatus.OPEN,
      } as EntryGetSummaryDto;

      expect(getResultCodes(entry)).toEqual([]);
    });

    it('joinResultCodes joins trimmed codes and ignores blank values', () => {
      expect(joinResultCodes([' COST ', '', '  ', 'ADJ'])).toBe('COST, ADJ');
    });
  });

  describe('handlePrintPage', () => {
    const printHelpers = (): PrintHelpersAccessor =>
      component as unknown as PrintHelpersAccessor;

    it('patches an error and does not generate a pdf when there are no entries', async () => {
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');
      const dto = { entries: [] } as unknown as ApplicationListGetPrintDto;

      await printHelpers().handlePrintPage(dto);

      expect(pdfStub.generatePagedApplicationListPdf).not.toHaveBeenCalled();
      expect(patchSpy).toHaveBeenCalledWith({
        errorSummary: [
          { text: APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint },
        ],
      });
    });

    it('generates a paged pdf when entries are present', async () => {
      const dto = {
        entries: [{ id: 'entry-1' }],
      } as ApplicationListGetPrintDto;

      await printHelpers().handlePrintPage(dto);

      expect(pdfStub.generatePagedApplicationListPdf).toHaveBeenCalledWith(
        dto,
        {
          crestUrl: '/assets/govuk-crest.png',
        },
      );
    });

    it('patches a retry error when pdf generation fails', async () => {
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');
      const dto = {
        entries: [{ id: 'entry-1' }],
      } as ApplicationListGetPrintDto;

      pdfStub.generatePagedApplicationListPdf.mockRejectedValueOnce(
        new Error('pdf failed'),
      );

      await printHelpers().handlePrintPage(dto);

      expect(patchSpy).toHaveBeenCalledWith({
        errorSummary: [
          { text: APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateRetry },
        ],
      });
    });

    it('keeps pdfLoading true until page PDF generation completes', async () => {
      let resolvePdf: (() => void) | undefined;
      const pendingPdf = new Promise<void>((resolve) => {
        resolvePdf = resolve;
      });
      pdfStub.generatePagedApplicationListPdf.mockReturnValueOnce(pendingPdf);

      patchDetailState({
        selectedIds: new Set(['entry-1']),
        selectedRows: [
          {
            id: 'entry-1',
            applicant: 'Applicant 1',
            respondent: 'Respondent 1',
            title: 'Title 1',
            location: 'LOC1',
            feeReq: 'Yes',
            resulted: 'No',
            status: 'OPEN',
          },
        ],
      });
      entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
        of({
          entryIds: ['entry-1'],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );
      component.id = 'list-123';
      await component.onPrintPageClick();
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();

      expect(vm().pdfLoading).toBe(true);

      resolvePdf?.();
      await pendingPdf;
      await flushSignalEffects(fixture);

      expect(vm().pdfLoading).toBe(false);
    });
  });

  describe('handlePrintContinuous', () => {
    const printHelpers = (): PrintHelpersAccessor =>
      component as unknown as PrintHelpersAccessor;

    it('patches an error and does not generate a pdf when there are no entries', async () => {
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');
      const dto = { entries: [] } as unknown as ApplicationListGetPrintDto;

      await printHelpers().handlePrintContinuous(dto);

      expect(
        pdfStub.generateContinuousApplicationListsPdf,
      ).not.toHaveBeenCalled();
      expect(patchSpy).toHaveBeenCalledWith({
        errorSummary: [
          { text: APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint },
        ],
      });
    });

    it('generates a continuous pdf when entries are present', async () => {
      const dto = {
        entries: [{ id: 'entry-1' }],
      } as ApplicationListGetPrintDto;

      await printHelpers().handlePrintContinuous(dto);

      expect(
        pdfStub.generateContinuousApplicationListsPdf,
      ).toHaveBeenCalledWith([dto], false);
    });

    it('patches a generic error when pdf generation fails', async () => {
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');
      const dto = {
        entries: [{ id: 'entry-1' }],
      } as ApplicationListGetPrintDto;

      pdfStub.generateContinuousApplicationListsPdf.mockRejectedValueOnce(
        new Error('pdf failed'),
      );

      await printHelpers().handlePrintContinuous(dto);

      expect(patchSpy).toHaveBeenCalledWith({
        errorSummary: [
          { text: APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric },
        ],
      });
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

    const bulkPreview = entriesApiStub.applicationListEntryBulkActionPreview;

    function selectionResponse(
      entryIds: string[],
    ): BulkActionPreviewResponseDto {
      return {
        action: BulkActionType.PRINT_CONTINUOUS,
        limit: 1050,
        selectedCount: entryIds.length,
        eligibleCount: entryIds.length,
        ineligibleCount: 0,
        entryIds,
        entries: [],
      };
    }

    function setResolvedIds(entryIds: string[]): void {
      bulkPreview.mockReturnValueOnce(
        of(selectionResponse(entryIds)) as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );
    }

    function holdPreview(): Subject<BulkActionPreviewResponseDto> {
      const response = new Subject<BulkActionPreviewResponseDto>();
      bulkPreview.mockReturnValueOnce(
        response as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );
      return response;
    }

    function clickPreview(): Promise<void> {
      return component.onPreviewPrintContinuous();
    }

    beforeEach(() => {
      popup.closed = false;
      component.id = 'list-1';
      patchDetailState({
        selectedIds: new Set(['entry-1', 'other-page-entry']),
      });
      bulkPreview.mockReset();
      open = jest.spyOn(window, 'open').mockReturnValue(popup);
    });

    afterEach(() => open.mockRestore());

    it('opens the popup before resolving the selection and passes selected IDs from across pages', async () => {
      setResolvedIds(['entry-1', 'other-page-entry', 'entry-1']);
      patchDetailState({ rows: [{ id: 'entry-1' }] });
      fixture.detectChanges();
      const previewButton = [
        ...(
          fixture.nativeElement as HTMLElement
        ).querySelectorAll<HTMLButtonElement>('button[type="button"]'),
      ].find((button) => button.textContent?.includes('Preview print cont'));
      const preview = jest.spyOn(component, 'onPreviewPrintContinuous');

      previewButton?.click();
      expect(open).toHaveBeenCalledWith(
        '',
        '_blank',
        expect.stringContaining('popup'),
      );
      expect(focus).toHaveBeenCalledTimes(1);
      expect(replace).not.toHaveBeenCalled();
      await preview.mock.results[0]?.value;

      expect(bulkPreview).toHaveBeenCalledTimes(1);
      expect(bulkPreview).toHaveBeenCalledWith({
        listId: 'list-1',
        applicationListEntryBulkActionPreviewRequestDto: {
          action: BulkActionType.PRINT_CONTINUOUS,
          selection: {
            selectionType: BulkActionSelectionType.IDS,
            entryIds: ['entry-1', 'other-page-entry'],
          },
        },
      });
      const url = new URL(
        String(replace.mock.lastCall?.[0]),
        window.location.origin,
      );
      const requestId = url.searchParams.get('requestId');
      expect(url.pathname).toBe('/applications-list/list-1/preview');
      expect(requestId).toBeTruthy();
      expect(setItem).toHaveBeenCalledWith(
        APPLICATIONS_LIST_PREVIEW_STORAGE,
        JSON.stringify({
          requestId,
          listId: 'list-1',
          entryIds: ['entry-1', 'other-page-entry'],
        }),
      );
      expect(setItem.mock.invocationCallOrder[0]).toBeLessThan(
        replace.mock.invocationCallOrder[0],
      );
      expect(apiStub.printApplicationLists).not.toHaveBeenCalled();
    });

    it.each(['succeeds', 'fails'])(
      'uses the newest selection when the earlier request %s',
      async (outcome) => {
        const earlier = holdPreview();
        const latest = holdPreview();
        const firstClick = clickPreview();
        patchDetailState({ selectedIds: new Set(['latest-entry']) });
        const secondClick = clickPreview();

        expect(open).toHaveBeenCalledTimes(1);
        expect(bulkPreview).toHaveBeenCalledTimes(2);
        expect(bulkPreview).toHaveBeenLastCalledWith({
          listId: 'list-1',
          applicationListEntryBulkActionPreviewRequestDto: {
            action: BulkActionType.PRINT_CONTINUOUS,
            selection: {
              selectionType: BulkActionSelectionType.IDS,
              entryIds: ['latest-entry'],
            },
          },
        });

        if (outcome === 'succeeds') {
          earlier.next(selectionResponse(['entry-1']));
        } else {
          earlier.error(new HttpErrorResponse({ status: 413 }));
        }
        await firstClick;
        expect(setItem).not.toHaveBeenCalled();
        expect(replace).not.toHaveBeenCalled();
        expect(close).not.toHaveBeenCalled();
        expect(vm().errorSummary).toEqual([]);
        expect(vm().previewRows).toBeNull();

        const latestResponse = selectionResponse(['latest-entry']);
        latest.next(latestResponse);
        await secondClick;

        expect(vm().previewRows).toEqual(latestResponse);
        expect(setItem).toHaveBeenCalledTimes(1);
        expect(JSON.parse(String(setItem.mock.lastCall?.[1]))).toMatchObject({
          entryIds: ['latest-entry'],
        });
        expect(replace).toHaveBeenCalledTimes(1);
      },
    );

    it('discards a result after the user closes the popup', async () => {
      const response = holdPreview();
      const click = clickPreview();
      popup.closed = true;
      response.next(selectionResponse(['entry-1']));
      await click;

      expect(open).toHaveBeenCalledTimes(1);
      expect(bulkPreview).toHaveBeenCalledTimes(1);
      expect(setItem).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
      expect(vm().previewRows).toBeNull();
    });

    it('resolves all matching entries with exclusions using the applied filters', async () => {
      const filter = { applicantSurname: 'Example' };
      patchDetailState({
        isFilterSelection: true,
        totalEntries: 3,
        excludedEntryIds: new Set(['excluded']),
        getFilters: filter,
      });
      setResolvedIds(['entry-1', 'other-page-entry']);
      await clickPreview();

      expect(bulkPreview).toHaveBeenCalledWith({
        listId: 'list-1',
        applicationListEntryBulkActionPreviewRequestDto: {
          action: BulkActionType.PRINT_CONTINUOUS,
          selection: {
            selectionType: BulkActionSelectionType.FILTER,
            filter,
            excludedEntryIds: ['excluded'],
          },
        },
      });
      expect(replace).toHaveBeenCalledTimes(1);
    });

    it('reports a blocked popup before resolving the selection', async () => {
      open.mockReturnValue(null);
      await clickPreview();
      expect(bulkPreview).not.toHaveBeenCalled();
      expect(vm().errorSummary).toEqual([
        { text: 'Allow popups for this site to preview print cont.' },
      ]);
    });

    it('closes the popup and preserves the bulk selection limit error', async () => {
      bulkPreview.mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 413 })),
      );
      await clickPreview();
      expect(close).toHaveBeenCalledTimes(1);
      expect(replace).not.toHaveBeenCalled();
      expect(vm().errorSummary).toEqual([
        {
          text: 'Affected rows exceeds 1050. Please reduce the number of rows selected',
        },
      ]);
    });

    it('closes the popup when the resolved selection is empty', async () => {
      setResolvedIds([]);
      await clickPreview();
      expect(close).toHaveBeenCalledTimes(1);
      expect(setItem).not.toHaveBeenCalled();
      expect(vm().errorSummary).toEqual([
        { text: APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint },
      ]);
    });
  });

  describe('onPrintContinuousClick', () => {
    it('clears notifications and sets a continuous print request when id exists', async () => {
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');
      const setSpy = jest.spyOn(
        (component as unknown as PrintRequestSignalAccessor).printRequest,
        'set',
      );

      component.id = 'list-123';
      entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
        of({
          entryIds: ['entry-1'],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );

      await component.onPrintContinuousClick();

      expect(patchSpy).toHaveBeenCalledWith({
        updateDone: false,
        updateInvalid: false,
        errorHint: '',
        errorSummary: [],
        createDone: false,
        bulkUploadDone: false,
        preserveErrorSummaryOnLoad: false,
        moveDone: false,
        updateOfficialsDone: false,
        updateFeesDone: false,
        deleteDone: false,
        pdfLoading: false,
      });
      expect(setSpy).toHaveBeenCalledWith({
        body: {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-123'],
            entryIds: ['entry-1'],
          },
        },
        mode: 'continuous',
      });
    });

    it('clears notifications and does not set a print request when id is missing', async () => {
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');
      const setSpy = jest.spyOn(
        (component as unknown as PrintRequestSignalAccessor).printRequest,
        'set',
      );

      component.id = '';

      await component.onPrintContinuousClick();

      expect(patchSpy).toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
    });
  });

  describe('onPrintPageClick', () => {
    it('clears notifications and sets a page print request when id exists', async () => {
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');
      const setSpy = jest.spyOn(
        (component as unknown as PrintRequestSignalAccessor).printRequest,
        'set',
      );

      component.id = 'list-123';
      entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
        of({
          entryIds: ['entry-1'],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );

      await component.onPrintPageClick();

      expect(patchSpy).toHaveBeenCalledWith({
        updateDone: false,
        updateInvalid: false,
        errorHint: '',
        errorSummary: [],
        createDone: false,
        bulkUploadDone: false,
        preserveErrorSummaryOnLoad: false,
        moveDone: false,
        updateOfficialsDone: false,
        updateFeesDone: false,
        deleteDone: false,
        pdfLoading: false,
      });
      expect(setSpy).toHaveBeenCalledWith({
        body: {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-123'],
            entryIds: ['entry-1'],
          },
        },
        mode: 'page',
      });
    });

    it('clears notifications and does not set a print request when id is missing', async () => {
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');
      const setSpy = jest.spyOn(
        (component as unknown as PrintRequestSignalAccessor).printRequest,
        'set',
      );

      component.id = '';
      patchDetailState({ pdfLoading: true });

      await component.onPrintPageClick();

      expect(patchSpy).toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
      expect(vm().pdfLoading).toBe(false);
    });

    it('leaves pdfLoading false when preview has no eligible entries', async () => {
      component.id = 'list-123';
      patchDetailState({ pdfLoading: true });
      entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
        of(null) as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );

      await component.onPrintPageClick();

      expect(vm().pdfLoading).toBe(false);
      expect(apiStub.printApplicationLists).not.toHaveBeenCalled();
    });
  });

  describe('printRequest effect', () => {
    it('clears pdfLoading when a request has no mode', async () => {
      patchDetailState({ pdfLoading: true });
      (component as unknown as PrintRequestSignalAccessor).printRequest.set({
        body: {
          bulkGetApplicationListEntriesRequestDto: { listIds: ['list-123'] },
        },
      });
      await flushSignalEffects(fixture);
      expect(vm().pdfLoading).toBe(false);
    });

    it('clears pdfLoading when the print API returns no entries', async () => {
      patchDetailState({ pdfLoading: true });
      apiStub.printApplicationLists.mockReturnValueOnce(of([]));
      (component as unknown as PrintRequestSignalAccessor).printRequest.set({
        body: {
          bulkGetApplicationListEntriesRequestDto: { listIds: ['list-123'] },
        },
        mode: 'page',
      });
      await flushSignalEffects(fixture);
      expect(vm().pdfLoading).toBe(false);
    });

    it('calls print api, clears the request, filters selected entries, and routes page mode to handlePrintPage', async () => {
      const setSpy = jest.spyOn(
        (component as unknown as PrintRequestSignalAccessor).printRequest,
        'set',
      );
      const handlePrintPageSpy = jest
        .spyOn(
          component as unknown as {
            handlePrintPage(dto: ApplicationListGetPrintDto): Promise<void>;
          },
          'handlePrintPage',
        )
        .mockResolvedValue();
      const handlePrintContinuousSpy = jest
        .spyOn(
          component as unknown as {
            handlePrintContinuous(
              dto: ApplicationListGetPrintDto,
            ): Promise<void>;
          },
          'handlePrintContinuous',
        )
        .mockResolvedValue();

      patchDetailState({ selectedIds: new Set(['entry-1']) });
      entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
        of({
          entryIds: ['entry-1'],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );

      (component as unknown as PrintRequestSignalAccessor).printRequest.set({
        body: {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-123'],
            entryIds: ['entry-1'],
          },
        },
        mode: 'page',
      });
      await flushSignalEffects(fixture);

      expect(apiStub.printApplicationLists).toHaveBeenCalledWith(
        {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-123'],
            entryIds: ['entry-1'],
          },
        },
        undefined,
        undefined,
        {
          transferCache: false,
        },
      );
      expect(setSpy).toHaveBeenCalledWith(null);
      expect(handlePrintPageSpy).toHaveBeenCalledWith([
        { entries: [{ id: 'entry-1' }, { id: 'entry-2' }] },
      ]);
      expect(handlePrintContinuousSpy).not.toHaveBeenCalled();
    });

    it('calls print api, clears the request, filters selected entries, and routes continuous mode to handlePrintContinuous', async () => {
      const setSpy = jest.spyOn(
        (component as unknown as PrintRequestSignalAccessor).printRequest,
        'set',
      );
      const handlePrintPageSpy = jest
        .spyOn(
          component as unknown as {
            handlePrintPage(dto: ApplicationListGetPrintDto): Promise<void>;
          },
          'handlePrintPage',
        )
        .mockResolvedValue();
      const handlePrintContinuousSpy = jest
        .spyOn(
          component as unknown as {
            handlePrintContinuous(
              dto: ApplicationListGetPrintDto,
            ): Promise<void>;
          },
          'handlePrintContinuous',
        )
        .mockResolvedValue();

      patchDetailState({ selectedIds: new Set(['entry-2']) });
      entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
        of({
          entryIds: ['entry-2'],
        } as BulkActionPreviewResponseDto) as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );

      (component as unknown as PrintRequestSignalAccessor).printRequest.set({
        body: {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-123'],
            entryIds: ['entry-2'],
          },
        },
        mode: 'continuous',
      });
      await flushSignalEffects(fixture);

      expect(apiStub.printApplicationLists).toHaveBeenCalledWith(
        {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-123'],
            entryIds: ['entry-2'],
          },
        },
        undefined,
        undefined,
        {
          transferCache: false,
        },
      );
      expect(setSpy).toHaveBeenCalledWith(null);
      expect(handlePrintContinuousSpy).toHaveBeenCalledWith([
        { entries: [{ id: 'entry-1' }, { id: 'entry-2' }] },
      ]);
      expect(handlePrintPageSpy).not.toHaveBeenCalled();
    });

    it('clears the request and patches errorSummary when the print api fails', async () => {
      const requestError = new HttpErrorResponse({
        status: 500,
        statusText: 'Server Error',
        error: { detail: 'Print failed' },
      });
      const setSpy = jest.spyOn(
        (component as unknown as PrintRequestSignalAccessor).printRequest,
        'set',
      );
      const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');

      apiStub.printApplicationLists.mockReturnValueOnce(
        throwError(() => requestError),
      );

      (component as unknown as PrintRequestSignalAccessor).printRequest.set({
        body: {
          bulkGetApplicationListEntriesRequestDto: {
            listIds: ['list-123'],
            entryIds: ['entry-1'],
          },
        },
        mode: 'page',
      });
      await flushSignalEffects(fixture);

      expect(setSpy).toHaveBeenCalledWith(null);
      expect(patchSpy).toHaveBeenCalledWith({
        errorSummary: [
          {
            text: getProblemText(requestError),
          },
        ],
        pdfLoading: false,
      });
    });
  });

  describe('formatPersonName', () => {
    it('returns null when applicant or name is missing', () => {
      expect(formatPersonName()).toBeNull();
      expect(formatPersonName({})).toBeNull();
    });

    it('formats title, forenames, and surname', () => {
      const applicant = {
        person: {
          name: {
            lastName: 'Smith',
            firstName: 'John',
            middleName: 'Paul',
            title: 'Mr',
          },
        },
      } as Applicant;

      expect(formatPersonName(applicant)).toBe('John Smith');
    });

    it('skips missing forenames', () => {
      const applicant = {
        person: {
          name: {
            lastName: 'Smith',
            firstName: 'John',
            title: 'Mr',
          },
        },
      } as Applicant;

      expect(formatPersonName(applicant)).toBe('John Smith');
    });
  });

  it('maps a 400 close error from navigation state onto the detail page', async () => {
    historyStateSpy.mockReturnValue({
      row: {
        id: 'id-1',
        location: 'LOC1',
        description: '',
        status: 'OPEN',
      },
      closeError: {
        status: 400,
        title: 'List cannot be closed',
        detail: 'All applications must have a Paid or Remitted Fee status.',
      },
    });

    const route = TestBed.inject(ActivatedRoute);
    jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockImplementation((key) => {
        if (key === 'close') {
          return 'error';
        }
        if (key === 'code') {
          return '400';
        }
        return null;
      });

    (
      component as unknown as {
        setCloseErrorFromNavigation(): void;
      }
    ).setCloseErrorFromNavigation();

    await flushSignalEffects(fixture);

    expect(vm().updateInvalid).toBe(true);
    expect(vm().errorHint).toBe('There is a problem');
    expect(vm().errorSummary).toEqual([
      {
        id: 'status-close',
        href: '#status',
        text: 'All applications must have a Paid or Remitted Fee status.',
      },
    ]);
    expect(vm().preserveErrorSummaryOnLoad).toBe(true);
  });

  it('renders close errors as text while preserving field links and internal IDs', async () => {
    const closeError = {
      id: 'status-close',
      href: '#status',
      text: 'List cannot be closed. Please result all the applications in the list and try again',
    };
    const durationError = {
      id: 'duration',
      href: '#duration-hours',
      text: 'Enter a duration',
    };
    patchDetailState({ errorSummary: [closeError, durationError] });
    await flushSignalEffects(fixture);

    const summary = fixture.debugElement.query(By.css('app-error-summary'));
    const items = summary.queryAll(By.css('li'));
    expect(items[0].nativeElement.textContent).toContain(closeError.text);
    expect(items[0].query(By.css('a'))).toBeNull();
    expect(items[1].query(By.css('a')).nativeElement.getAttribute('href')).toBe(
      '#duration-hours',
    );
    expect(vm().errorSummary).toEqual([closeError, durationError]);
  });

  it('maps move errors from navigation state onto the detail page', async () => {
    historyStateSpy.mockReturnValue({
      row: {
        id: 'id-1',
        location: 'LOC1',
        description: '',
        status: 'OPEN',
      },
      moveError: 'Unable to move applications right now.',
    });

    const route = TestBed.inject(ActivatedRoute);
    jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockImplementation((key) => {
        if (key === 'move') {
          return 'error';
        }
        return null;
      });

    (
      component as unknown as {
        setMoveErrorFromNavigation(): void;
      }
    ).setMoveErrorFromNavigation();

    await flushSignalEffects(fixture);

    expect(vm().updateInvalid).toBe(true);
    expect(vm().errorHint).toBe('There is a problem');
    expect(vm().errorSummary).toEqual([
      {
        id: '',
        href: '',
        text: 'Unable to move applications right now.',
      },
    ]);
    expect(vm().preserveErrorSummaryOnLoad).toBe(true);
  });

  it('maps fee update errors from navigation state onto the detail page', async () => {
    historyStateSpy.mockReturnValue({
      row: {
        id: 'id-1',
        location: 'LOC1',
        description: '',
        status: 'OPEN',
      },
      updateFeeError: 'Unable to update fees right now.',
    });

    const route = TestBed.inject(ActivatedRoute);
    jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockImplementation((key) => {
        if (key === 'updateFee') {
          return 'error';
        }
        return null;
      });

    (
      component as unknown as {
        setUpdateFeeErrorFromNavigation(): void;
      }
    ).setUpdateFeeErrorFromNavigation();

    await flushSignalEffects(fixture);

    expect(vm().updateInvalid).toBe(true);
    expect(vm().errorHint).toBe('There is a problem');
    expect(vm().errorSummary).toEqual([
      {
        id: '',
        href: '',
        text: 'Unable to update fees right now.',
      },
    ]);
    expect(vm().preserveErrorSummaryOnLoad).toBe(true);
  });

  it('maps application entry delete errors from navigation query params onto the detail page', async () => {
    historyStateSpy.mockReturnValue({
      row: {
        id: 'id-1',
        location: 'LOC1',
        description: '',
        status: 'OPEN',
      },
      deleteError: 'Could not delete the selected application',
    });

    const route = TestBed.inject(ActivatedRoute);
    jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockImplementation((key) => {
        if (key === 'deleteSuccess') {
          return 'false';
        }
        if (key === 'errMsg') {
          return 'Could not delete the selected application';
        }
        return null;
      });

    (
      component as unknown as {
        setDeleteErrorFromNavigation(): void;
      }
    ).setDeleteErrorFromNavigation();

    await flushSignalEffects(fixture);

    expect(vm().updateInvalid).toBe(true);
    expect(vm().errorHint).toBe('There is a problem');
    expect(vm().errorSummary).toEqual([
      {
        id: '',
        href: '',
        text: 'Could not delete the selected application',
      },
    ]);
    expect(vm().preserveErrorSummaryOnLoad).toBe(true);
    expect(vm().deleteDone).toBe(false);

    const errorSummary = fixture.debugElement.query(
      By.css('app-error-summary'),
    );
    expect(errorSummary.componentInstance.items()).toEqual([
      {
        id: '',
        href: '',
        text: 'Could not delete the selected application',
      },
    ]);
  });

  it('sets moveDone when moveEntriesSuccessful query param is true', () => {
    const route = TestBed.inject(ActivatedRoute);
    jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockImplementation((key) => {
        if (key === 'moveEntriesSuccessful') {
          return 'true';
        }
        return null;
      });

    component.setSuccessBanner();

    expect(vm().moveDone).toBe(true);
  });

  it('sets updateFeesDone when bulkFeeUpdateSuccessful query param is true', () => {
    const route = TestBed.inject(ActivatedRoute);
    jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockImplementation((key) => {
        if (key === 'bulkFeeUpdateSuccessful') {
          return 'true';
        }
        return null;
      });

    component.setSuccessBanner();

    expect(vm().updateFeesDone).toBe(true);
  });

  it('setSuccessBanner: sets deleteDone and clears deleteSuccess query param', () => {
    const route = TestBed.inject(ActivatedRoute);
    const router = TestBed.inject(Router);

    jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockImplementation((key) => (key === 'deleteSuccess' ? 'true' : null));
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    component.setSuccessBanner();

    expect(vm().deleteDone).toBe(true);
    expect(navigateSpy).toHaveBeenCalledWith([], {
      relativeTo: route,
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
  });

  it.each([
    [1940.5, '\nTotal fees for uploaded applications: £1,940.50\n'],
    [0, '\nTotal fees for uploaded applications: £0.00\n'],
    [undefined, ''],
    [null, ''],
    ['940.00', ''],
    [Number.NaN, ''],
    [Number.POSITIVE_INFINITY, ''],
  ])(
    'sets bulk upload success banner with total %s',
    (totalFeeValue, expectedTotal) => {
      historyStateSpy.mockReturnValue({
        row: {
          id: 'id-1',
          location: 'LOC1',
          description: '',
          status: 'OPEN',
        },
        msg: '3 applications imported successfully.',
        jobId: 'job-123',
        totalFeeValue,
      });

      const route = TestBed.inject(ActivatedRoute);
      jest
        .spyOn(route.snapshot.queryParamMap, 'get')
        .mockImplementation((key) => {
          if (key === 'bulkUploadSuccess') {
            return 'true';
          }
          return null;
        });

      component.setSuccessBanner();

      expect(vm().bulkUploadDone).toBe(true);
      expect(vm().bulkUploadBannerText).toBe(
        `3 applications imported successfully.${expectedTotal}`,
      );
      expect(component.bulkUploadJobId()).toBe('job-123');
    },
  );

  it('preserves returned close errors when the detail page reload completes', async () => {
    patchDetailState({
      updateInvalid: true,
      errorSummary: [
        {
          id: 'status-close',
          href: '#status',
          text: 'All applications must have a Paid or Remitted Fee status.',
        },
      ],
      preserveErrorSummaryOnLoad: true,
    });

    component.id = 'list-123';
    component.loadListDetailsInfo();
    await flushSignalEffects(fixture);

    expect(vm().updateInvalid).toBe(true);
    expect(vm().errorSummary).toEqual([
      {
        id: 'status-close',
        href: '#status',
        text: 'All applications must have a Paid or Remitted Fee status.',
      },
    ]);
    expect(vm().preserveErrorSummaryOnLoad).toBe(true);
  });

  describe('onTabSelected', () => {
    it('should reset error summary when applications tab has validation issues', () => {
      jest.spyOn(component, 'vm').mockReturnValue({
        errorSummary: [{ text: 'Something went wrong' }],
        updateInvalid: false,
        preserveErrorSummaryOnLoad: false,
      } as ApplicationsListDetailState);

      const resetSpy = jest.spyOn(
        component as unknown as { resetErrorSummary(): void },
        'resetErrorSummary',
      );

      component.onTabSelected('applications');

      expect(resetSpy).toHaveBeenCalled();
    });

    it('should reset success banner when applications tab has no errors but updateDone is true', () => {
      jest.spyOn(component, 'vm').mockReturnValue({
        errorSummary: [] as ErrorItem[],
        updateInvalid: false,
        updateDone: true,
        preserveErrorSummaryOnLoad: false,
      } as ApplicationsListDetailState);

      const resetBannerSpy = jest.spyOn(
        component as unknown as { resetSuccessBanner(): void },
        'resetSuccessBanner',
      );

      component.onTabSelected('applications');

      expect(resetBannerSpy).toHaveBeenCalled();
    });

    it('should NOT reset error summary when a different tab is selected', () => {
      jest.spyOn(component, 'vm').mockReturnValue({
        errorSummary: [{ text: 'Something went wrong' }],
        updateInvalid: true,
        preserveErrorSummaryOnLoad: false,
      } as ApplicationsListDetailState);

      const resetSpy = jest.spyOn(
        component as unknown as { resetErrorSummary(): void },
        'resetErrorSummary',
      );

      component.onTabSelected('details');

      expect(resetSpy).not.toHaveBeenCalled();
    });
  });

  it('ResetSuccessBanner should reset success banners', () => {
    const patchSpy = jest.spyOn(component['detailSignalState'], 'patch');

    (
      component as unknown as { resetSuccessBanner(): void }
    ).resetSuccessBanner();

    expect(patchSpy).toHaveBeenCalledWith({
      updateDone: false,
      updateOfficialsDone: false,
      createDone: false,
      updateFeesDone: false,
      moveDone: false,
      bulkUploadDone: false,
    });
  });

  it('onPageChange patches page + preserves selectedIds + triggers load', () => {
    const loadSpy = jest
      .spyOn(component, 'loadListDetailsInfo')
      .mockImplementation(() => undefined);

    patchDetailState({
      selectedIds: new Set(['a', 'b']),
      selectedRows: [{ id: 'a' }],
    });

    component.onPageChange(3);

    expect(vm().currentPage).toBe(3);
    expect(vm().selectedIds).toEqual(new Set(['a', 'b']));
    expect(vm().selectedRows).toEqual([]);
    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it('onPageChange preserves selectedIds when all matching rows are selected', () => {
    const loadSpy = jest
      .spyOn(component, 'loadListDetailsInfo')
      .mockImplementation(() => undefined);

    patchDetailState({
      selectedIds: new Set(['a', 'b']),
      allMatchingSelected: true,
      selectedRows: [{ id: 'a' }],
    });

    component.onPageChange(2);

    expect(vm().currentPage).toBe(2);
    expect(vm().selectedIds).toEqual(new Set(['a', 'b']));
    expect(vm().selectedRows).toEqual([]);
    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it('onSortChange stores the UI sort key, resets to page 0, and reloads data', () => {
    const loadSpy = jest
      .spyOn(component, 'loadListDetailsInfo')
      .mockImplementation(() => undefined);
    patchDetailState({ currentPage: 5 });

    component.onSortChange({ key: 'title', direction: 'desc' });

    expect(vm().sortField).toEqual({
      key: 'title',
      direction: 'desc',
    });
    expect(vm().currentPage).toBe(0);
    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it('caches columns and refreshes them when exact filters change', () => {
    patchDetailState({
      getFilters: { sequenceNumber: 7, feeRequired: false },
    });
    const columns = component.columns;
    expect(component.columns).toBe(columns);

    component.submitAttempt.update((attempt) => attempt + 1);
    expect(component.columns).toBe(columns);

    patchDetailState({ currentPage: 2 });
    expect(component.columns).toBe(columns);
    patchDetailState({ isLoading: false });
    expect(component.columns).toBe(columns);
    patchDetailState({ isLoading: true });
    expect(component.columns).toBe(columns);

    patchDetailState({ getFilters: {} });
    expect(component.columns).not.toBe(columns);
    for (const field of ['sequenceNumber', 'feeReq']) {
      expect(
        component.columns.find((column) => column.field === field),
      ).not.toEqual(expect.objectContaining({ sortable: false }));
    }

    patchDetailState({ getFilters: { feeRequired: true } });
    expect(
      component.columns.find((column) => column.field === 'feeReq'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(component.columns).toBe(component.columns);
  });

  it('disables exact-filter sorting and keeps partial resulted sorting enabled', () => {
    patchDetailState({
      getFilters: {
        sequenceNumber: 7,
        feeRequired: false,
        resulted: 'YES',
      },
    });

    expect(
      component.columns.find((column) => column.field === 'sequenceNumber'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(
      component.columns.find((column) => column.field === 'feeReq'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(
      component.columns.find((column) => column.field === 'resulted'),
    ).not.toEqual(expect.objectContaining({ sortable: false }));
  });

  it('ignores sequence and fee sort changes when matching exact filters are active', () => {
    const loadSpy = jest
      .spyOn(component, 'loadListDetailsInfo')
      .mockImplementation(() => undefined);
    patchDetailState({
      currentPage: 5,
      sortField: { key: 'title', direction: 'asc' },
      getFilters: { sequenceNumber: 7, feeRequired: true, resulted: 'NO' },
    });

    component.onSortChange({ key: 'sequenceNumber', direction: 'desc' });
    component.onSortChange({ key: 'feeReq', direction: 'desc' });

    expect(vm().sortField).toEqual({
      key: 'title',
      direction: 'asc',
    });
    expect(vm().currentPage).toBe(5);
    expect(loadSpy).not.toHaveBeenCalled();
  });

  it('resets an active filtered sort when matching search filters are applied', () => {
    patchDetailState({
      sortField: { key: 'feeReq', direction: 'desc' },
    });

    component.onSearchStarted({ feeRequired: true });

    expect(vm().sortField).toEqual({
      key: 'sequenceNumber',
      direction: 'asc',
    });
  });

  describe('onUpdateFeeButtonClick', () => {
    it('shows an error when all selected applications do not require fees', async () => {
      const navigateSpy = jest.spyOn(TestBed.inject(Router), 'navigate');
      jest
        .spyOn(component as unknown as BulkPreviewAccessor, 'getBulkPreview')
        .mockResolvedValue({
          action: BulkActionType.UPDATE_FEE_DETAILS,
          limit: 2000,
          selectedCount: 1,
          eligibleCount: 0,
          ineligibleCount: 1,
          entryIds: ['entry-1'],
          entries: [
            {
              id: 'entry-1',
              applicant: {
                organisation: {
                  name: 'Applicant 2',
                  contactDetails: { addressLine1: 'Applicant address' },
                },
              },
              respondent: {
                organisation: {
                  name: 'Respondent 2',
                  contactDetails: { addressLine1: 'Respondent address' },
                },
              },
              applicationTitle: 'Title 2',
              isFeeRequired: true,
              isResulted: true,
              resulted: [{ resultCode: 'ADJ', title: 'Adjourned' }],
              status: ApplicationListStatus.OPEN,
            },
          ],
        });

      await component.onUpdateFeeButtonClick();

      expect(vm().errorSummary).toEqual([
        {
          text: 'Cannot update application(s) that do not require a fee',
        },
      ]);
      expect(navigateSpy).not.toHaveBeenCalledWith(
        ['bulk-update-fee'],
        expect.anything(),
      );
    });

    it('shows an error when bulk preview endpoint returns no rows', async () => {
      const navigateSpy = jest.spyOn(TestBed.inject(Router), 'navigate');
      jest
        .spyOn(component as unknown as BulkPreviewAccessor, 'getBulkPreview')
        .mockResolvedValue({
          action: BulkActionType.UPDATE_FEE_DETAILS,
          limit: 2000,
          selectedCount: 1,
          eligibleCount: 0,
          ineligibleCount: 1,
          entryIds: ['entry-1'],
          entries: [],
        });

      await component.onUpdateFeeButtonClick();

      expect(vm().errorSummary).toEqual([
        {
          text: 'No rows have been selected. If you believe this is in error, contact support',
        },
      ]);
      expect(navigateSpy).not.toHaveBeenCalledWith(
        ['bulk-update-fee'],
        expect.anything(),
      );
    });

    it('filters out fee-exempt rows before navigating to bulk fee update', async () => {
      const navigateSpy = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      jest
        .spyOn(component as unknown as BulkPreviewAccessor, 'getBulkPreview')
        .mockResolvedValue({
          action: BulkActionType.UPDATE_FEE_DETAILS,
          limit: 2000,
          selectedCount: 2,
          eligibleCount: 1,
          ineligibleCount: 1,
          entryIds: ['entry-2'],
          entries: [
            {
              id: 'entry-2',
              applicant: {
                organisation: {
                  name: 'Applicant 2',
                  contactDetails: { addressLine1: 'Applicant address' },
                },
              },
              respondent: {
                organisation: {
                  name: 'Respondent 2',
                  contactDetails: { addressLine1: 'Respondent address' },
                },
              },
              applicationTitle: 'Title 2',
              isFeeRequired: true,
              isResulted: true,
              resulted: [{ resultCode: 'ADJ', title: 'Adjourned' }],
              status: ApplicationListStatus.OPEN,
            },
          ],
        });

      await component.onUpdateFeeButtonClick();

      expect(navigateSpy).toHaveBeenCalledTimes(1);
      const [commands, navigationExtras] = navigateSpy.mock.calls[0];
      expect(commands).toEqual(['bulk-update-fee']);
      expect(navigationExtras?.relativeTo).toBe(TestBed.inject(ActivatedRoute));
      expect(navigationExtras?.state).toEqual({
        removedApplicationsWarning: true,
        entriesToUpdateFee: [
          {
            id: 'entry-2',
            applicant: 'Applicant 2',
            respondent: 'Respondent 2',
            title: 'Title 2',
            feeRequired: 'Yes',
            resulted: 'ADJ',
          },
        ],
      });
    });

    it('sets removedApplicationsWarning to false when every selected row requires a fee', async () => {
      const navigateSpy = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      jest
        .spyOn(component as unknown as BulkPreviewAccessor, 'getBulkPreview')
        .mockResolvedValue({
          action: BulkActionType.UPDATE_FEE_DETAILS,
          limit: 2000,
          selectedCount: 1,
          eligibleCount: 1,
          ineligibleCount: 0,
          entryIds: ['entry-2'],
          entries: [
            {
              id: 'entry-2',
              applicant: {
                organisation: {
                  name: 'Applicant 2',
                  contactDetails: { addressLine1: 'Applicant address' },
                },
              },
              respondent: {
                organisation: {
                  name: 'Respondent 2',
                  contactDetails: { addressLine1: 'Respondent address' },
                },
              },
              applicationTitle: 'Title 2',
              isFeeRequired: true,
              isResulted: true,
              resulted: [{ resultCode: 'ADJ', title: 'Adjourned' }],
              status: ApplicationListStatus.OPEN,
            },
          ],
        });

      await component.onUpdateFeeButtonClick();

      expect(navigateSpy).toHaveBeenCalledTimes(1);
      const [commands, navigationExtras] = navigateSpy.mock.calls[0];
      expect(commands).toEqual(['bulk-update-fee']);
      expect(navigationExtras?.relativeTo).toBe(TestBed.inject(ActivatedRoute));
      expect(navigationExtras?.state).toEqual({
        removedApplicationsWarning: false,
        entriesToUpdateFee: [
          {
            id: 'entry-2',
            applicant: 'Applicant 2',
            respondent: 'Respondent 2',
            title: 'Title 2',
            feeRequired: 'Yes',
            resulted: 'ADJ',
          },
        ],
      });
    });
  });

  describe('onBulkUploadBannerClick', () => {
    it('only displays the fee update link when an uploaded entry is eligible', async () => {
      patchDetailState({ bulkUploadDone: true });
      component.bulkUploadFeeUpdateAvailable.set(false);
      await flushSignalEffects(fixture);

      let banner = fixture.debugElement.query(By.css('app-success-banner'));
      expect(banner.componentInstance.linkText()).toBeUndefined();

      component.bulkUploadFeeUpdateAvailable.set(true);
      await flushSignalEffects(fixture);

      banner = fixture.debugElement.query(By.css('app-success-banner'));
      expect(banner.componentInstance.linkText()).toBe(
        'Click here to update fee details on newly uploaded applications',
      );
    });

    it.each([
      [1, true],
      [0, false],
    ])(
      'sets fee update link availability for %s eligible uploaded entries',
      async (eligibleCount, expected) => {
        entriesApiStub.getBulkResultApplicationListEntriesByJobId.mockReset();
        entriesApiStub.applicationListEntryBulkActionPreview.mockReset();
        entriesApiStub.getBulkResultApplicationListEntriesByJobId.mockReturnValue(
          of(['entry-1']) as never,
        );
        entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValue(
          of({
            action: BulkActionType.UPDATE_FEE_DETAILS,
            limit: 2000,
            selectedCount: 1,
            eligibleCount,
            ineligibleCount: eligibleCount ? 0 : 1,
            entryIds: eligibleCount ? ['entry-1'] : [],
            entries: [],
          }),
        );
        component.id = 'list-123';
        component.bulkUploadJobId.set('job-123');

        await component['setBulkUploadFeeUpdateAvailability']();

        expect(component.bulkUploadFeeUpdateAvailable()).toBe(expected);
        expect(
          entriesApiStub.applicationListEntryBulkActionPreview,
        ).toHaveBeenCalledWith({
          listId: 'list-123',
          applicationListEntryBulkActionPreviewRequestDto: {
            action: BulkActionType.UPDATE_FEE_DETAILS,
            selection: {
              selectionType: BulkActionSelectionType.IDS,
              entryIds: ['entry-1'],
            },
          },
        });
      },
    );

    it('shows the fee link for a mixed upload with eligible and ineligible entries', async () => {
      entriesApiStub.getBulkResultApplicationListEntriesByJobId.mockReturnValue(
        of(['fee-entry', 'no-fee-entry']) as never,
      );
      entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValue(
        of({
          action: BulkActionType.UPDATE_FEE_DETAILS,
          limit: 1050,
          selectedCount: 2,
          eligibleCount: 1,
          ineligibleCount: 1,
          entryIds: ['fee-entry'],
          entries: [],
        }),
      );
      component.id = 'list-123';
      component.bulkUploadJobId.set('job-123');
      await component['setBulkUploadFeeUpdateAvailability']();
      expect(component.bulkUploadFeeUpdateAvailable()).toBe(true);
    });

    it('keeps the link hidden without replacing the upload success when eligibility cannot be loaded', async () => {
      entriesApiStub.getBulkResultApplicationListEntriesByJobId.mockReset();
      entriesApiStub.applicationListEntryBulkActionPreview.mockReset();
      entriesApiStub.getBulkResultApplicationListEntriesByJobId.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );
      patchDetailState({ bulkUploadDone: true, errorSummary: [] });
      component.bulkUploadJobId.set('job-123');

      await component['setBulkUploadFeeUpdateAvailability']();

      expect(component.bulkUploadFeeUpdateAvailable()).toBe(false);
      expect(vm().bulkUploadDone).toBe(true);
      expect(vm().errorSummary).toEqual([]);
      expect(
        entriesApiStub.applicationListEntryBulkActionPreview,
      ).not.toHaveBeenCalled();
    });

    it('loads uploaded entry ids, patches selection, and opens bulk fee update', async () => {
      entriesApiStub.getBulkResultApplicationListEntriesByJobId.mockReturnValue(
        of(['entry-1', 'entry-2']) as never,
      );
      component.bulkUploadJobId.set('job-123');
      patchDetailState({
        isFilterSelection: true,
        excludedEntryIds: new Set(['entry-1']),
      });

      const updateFeeSpy = jest
        .spyOn(component, 'onUpdateFeeButtonClick')
        .mockResolvedValue();

      await component.onBulkUploadBannerClick();

      expect(
        entriesApiStub.getBulkResultApplicationListEntriesByJobId,
      ).toHaveBeenCalledWith({ jobId: 'job-123' });
      expect(vm().selectedIds).toEqual(new Set(['entry-1', 'entry-2']));
      expect(vm().isFilterSelection).toBe(false);
      expect(vm().excludedEntryIds.size).toBe(0);
      expect(updateFeeSpy).toHaveBeenCalled();
    });

    it('shows an error when no uploaded entry ids are returned', async () => {
      entriesApiStub.getBulkResultApplicationListEntriesByJobId.mockReturnValue(
        of([]) as never,
      );
      component.bulkUploadJobId.set('job-123');

      const updateFeeSpy = jest
        .spyOn(component, 'onUpdateFeeButtonClick')
        .mockResolvedValue();

      await component.onBulkUploadBannerClick();

      expect(vm().errorSummary).toEqual([
        { text: 'Failed to get new bulk uploaded applications' },
      ]);
      expect(updateFeeSpy).not.toHaveBeenCalled();
    });

    it('shows the backend error and hides the banner when loading uploaded ids fails', async () => {
      const httpError = new HttpErrorResponse({
        status: 500,
        statusText: 'boom',
      });

      entriesApiStub.getBulkResultApplicationListEntriesByJobId.mockReturnValue(
        throwError(() => httpError),
      );
      patchDetailState({ bulkUploadDone: true });
      component.bulkUploadJobId.set('job-123');

      await component.onBulkUploadBannerClick();

      expect(vm().bulkUploadDone).toBe(false);
      expect(vm().errorSummary).toEqual([
        { text: 'Failed to get new bulk uploaded applications' },
      ]);
    });
  });

  describe('noEntries', () => {
    it('is false while loading', () => {
      patchDetailState({ isLoading: true, updateInvalid: false, rows: [] });
      expect(component.noEntries).toBe(false);
    });

    it('is false when updateInvalid is true', () => {
      patchDetailState({ isLoading: false, updateInvalid: true, rows: [] });
      expect(component.noEntries).toBe(false);
    });

    it('is true when not loading, not invalid, and no rows', () => {
      patchDetailState({ isLoading: false, updateInvalid: false, rows: [] });
      expect(component.noEntries).toBe(true);
    });
  });

  describe('loadListDetailsInfo', () => {
    it('calls API with listId, page (0-based), size; patches rows, clears errors, updates selection', async () => {
      component.id = 'list-123';

      patchDetailState({
        currentPage: 1,
        pageSize: 10,
        sortField: { key: 'sequenceNumber', direction: 'asc' },
        selectedIds: new Set(['stale-id']),
      });

      const dto = {
        entriesCount: 1,
      } as unknown as ApplicationListGetDetailDto;

      apiStub.getApplicationList.mockReturnValueOnce(
        of(
          new HttpResponse<ApplicationListGetDetailDto>({
            status: 200,
            body: dto,
            headers: new HttpHeaders({ ETag: '"etag-v2"' }),
          }),
        ),
      );

      component.loadListDetailsInfo();
      await flushSignalEffects(fixture);

      expect(entriesApiStub.getApplicationListEntries).toHaveBeenCalledWith(
        expect.objectContaining({
          listId: 'list-123',
          pageNumber: 1,
          pageSize: 10,
          sort: ['sequenceNumber,asc'],
        }),
        'response',
        false,
        { transferCache: false },
      );

      expect(apiStub.getApplicationList).toHaveBeenNthCalledWith(
        2,
        {
          listId: 'list-123',
          pageNumber: 1,
          pageSize: 10,
        },
        'response',
        false,
        { transferCache: false },
      );

      expect(vm().isLoading).toBe(false);
      expect(vm().updateInvalid).toBe(false);
      expect(vm().errorHint).toBe('');
      expect(vm().errorSummary).toEqual([]);

      expect(vm().rows).toEqual([
        {
          id: 'abc',
          sequenceNumber: 7,
          accountNumber: '',
          applicant: null,
          respondent: 'Acme',
          postCode: 'AB12 3CD',
          title: 'Land Registry Appeal',
          feeReq: 'Yes',
          resulted: '',
        },
      ]);

      expect(vm().selectedIds.has('stale-id')).toBe(true);
      expect(vm().selectedRows).toEqual([]);
      expect(vm().totalPages).toBe(0);
    });

    it('sets error state on API failure', async () => {
      component.id = 'list-123';

      apiStub.getApplicationList.mockReturnValueOnce(
        throwError(
          () => new HttpErrorResponse({ status: 500, statusText: 'boom' }),
        ),
      );

      patchDetailState({ selectedIds: new Set(['x', 'y']) });

      component.loadListDetailsInfo();
      await flushSignalEffects(fixture);

      expect(vm().updateInvalid).toBe(true);
      expect(vm().rows).toEqual([]);
      expect(vm().totalPages).toBe(0);
      expect(vm().selectedIds.size).toBe(0);
      expect(vm().errorSummary.length).toBeGreaterThan(0);
    });
  });

  it('setSuccessBanner: sets createDone to true when listCreated=true', () => {
    const route = TestBed.inject(ActivatedRoute);
    const routeSpy = jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockReturnValue('true');
    historyStateSpy.mockReturnValue({ created: true });

    component.setSuccessBanner();

    expect(routeSpy).toHaveBeenCalledWith('listCreated');
    expect(component.vm().createDone).toBe(true);
  });

  it('setSuccessBanner: sets createDone to false when listCreated=false', () => {
    const route = TestBed.inject(ActivatedRoute);
    const routeSpy = jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockReturnValue('false');

    component.setSuccessBanner();

    expect(routeSpy).toHaveBeenCalledWith('listCreated');
    expect(component.vm().createDone).toBe(false);
  });

  it('setSuccessBanner: sets updateOfficialsDone when updateOfficialsSuccessful=true', () => {
    const route = TestBed.inject(ActivatedRoute);
    jest
      .spyOn(route.snapshot.queryParamMap, 'get')
      .mockImplementation((key: string) =>
        key === 'updateOfficialsSuccessful' ? 'true' : null,
      );

    component.setSuccessBanner();

    expect(component.vm().updateOfficialsDone).toBe(true);
  });

  it.each([ApplicationListStatus.OPEN, ApplicationListStatus.CLOSED])(
    'renders entry navigation as links for %s lists',
    (status) => {
      component.id = 'list-9';
      component.listStatus.set(status);
      patchDetailState({
        rows: [{ id: 'entry-123', title: 'Synthetic entry' }],
      });
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      const links = [...root.querySelectorAll('tbody a[href]')];
      const open = links.find((link) => link.textContent?.trim() === 'Open');
      expect(open?.getAttribute('href')).toBe(
        `/applications-list/list-9/${status === ApplicationListStatus.CLOSED ? 'update-notes' : 'update-entry'}/entry-123`,
      );
      expect(open?.hasAttribute('role')).toBe(false);
      const remove = links.find(
        (link) => link.textContent?.trim() === 'Delete',
      );
      if (status === ApplicationListStatus.OPEN) {
        expect(remove?.getAttribute('href')).toBe(
          '/applications-list/list-9/entry-123/delete',
        );
      } else {
        expect(remove).toBeUndefined();
      }
    },
  );

  it.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])(
    'preserves native entry link navigation for %s',
    async (modifier) => {
      const navigate = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      navigate.mockClear();
      const event = new MouseEvent('click', {
        [modifier]: true,
        cancelable: true,
      });
      await component.openUpdate({ id: 'entry-123' }, event);
      await component.onDeleteButtonClick({ id: 'entry-123' }, event);
      expect(event.defaultPrevented).toBe(false);
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it('openUpdate: navigates with state & queryParams', async () => {
    const router = TestBed.inject(Router);
    const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const scroll = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);

    component.id = 'list-9';

    const navigation = component.openUpdate({
      id: 'entry-123',
      applicant: 'Alice',
      respondent: 'Bob',
      title: 'Case XYZ',
    });
    expect(scroll).not.toHaveBeenCalled();
    await navigation;
    expect(scroll).toHaveBeenCalledWith(0, 0);
    scroll.mockRestore();

    expect(navSpy).toHaveBeenCalledWith(
      ['/applications-list', 'list-9', 'update-entry', 'entry-123'],
      {
        state: {
          appListId: 'list-9',
          resultApplicantContext: {
            applicant: 'Alice',
            respondent: 'Bob',
            title: 'Case XYZ',
          },
        },
      },
    );
  });

  it('openUpdate: leaves scrolling unchanged when navigation is cancelled', async () => {
    jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(false);
    const scroll = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    await component.openUpdate({ id: 'entry-123' });
    expect(scroll).not.toHaveBeenCalled();
    scroll.mockRestore();
  });

  it('onSelectedRowsChange: patches selectedRows in state', () => {
    const rows: Row[] = [{ id: 'id-1', resulted: 'No' }];
    component.onSelectedRowsChange(rows);
    expect(vm().selectedRows).toEqual(rows);
  });

  it('onSelectedIdsChange patches selected ids and allMatchingSelected', () => {
    patchDetailState({
      rows: [
        { id: 'id-1', title: 'One' },
        { id: 'id-2', title: 'Two' },
      ],
      totalEntries: 2,
    });

    component.onSelectedIdsChange(new Set(['id-1', 'id-2']));

    expect(vm().selectedIds).toEqual(new Set(['id-1', 'id-2']));
    expect(vm().selectedRows).toEqual([]);
    expect(vm().allMatchingSelected).toBe(true);
  });

  it('onHeaderSelectAllChange selects all matching rows when checked', () => {
    const selectAllSpy = jest.spyOn(component, 'onSelectAllMatchingClick');

    component.onHeaderSelectAllChange(true);

    expect(selectAllSpy).toHaveBeenCalledTimes(1);
  });

  it('onHeaderSelectAllChange clears selection when unchecked', () => {
    patchDetailState({
      selectedIds: new Set(['id-1']),
      selectedRows: [{ id: 'id-1' }],
      isSelectingAll: true,
      allMatchingSelected: true,
    });

    component.onHeaderSelectAllChange(false);

    expect(vm().selectedIds.size).toBe(0);
    expect(vm().selectedRows).toEqual([]);
    expect(vm().isSelectingAll).toBe(false);
    expect(vm().allMatchingSelected).toBe(false);
  });

  it('onSelectAllMatchingClick selects visible rows as a filter selection', () => {
    patchDetailState({
      rows: [{ id: 'abc', title: 'Visible row' }],
      totalEntries: 2,
      getFilters: { applicantName: 'Smith' },
    });
    component.id = 'list-123';

    component.onSelectAllMatchingClick();

    expect(vm().selectedIds).toEqual(new Set(['abc']));
    expect(vm().selectedRows).toEqual([{ id: 'abc', title: 'Visible row' }]);
    expect(vm().allMatchingSelected).toBe(true);
    expect(vm().isFilterSelection).toBe(true);
  });

  it('tracks excluded visible rows when a filter selection is edited', () => {
    patchDetailState({
      rows: [
        { id: 'abc', title: 'Visible row' },
        { id: 'def', title: 'Visible row 2' },
      ],
      totalEntries: 4,
    });
    component.id = 'list-123';

    component.onSelectAllMatchingClick();
    component.onSelectedIdsChange(new Set(['abc']));

    expect(vm().excludedEntryIds).toEqual(new Set(['def']));
    expect(component.selectedCount).toBe(3);
    expect(component.tableSelectedIds()).toEqual(new Set(['abc']));
  });

  it('requests a bulk preview using filter selection and excluded ids', async () => {
    jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    entriesApiStub.applicationListEntryBulkActionPreview.mockReset();
    entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
      of({
        action: BulkActionType.RESULT_SELECTED,
        limit: 2000,
        selectedCount: 1,
        eligibleCount: 1,
        ineligibleCount: 0,
        entryIds: ['abc'],
        entries: [
          {
            id: 'abc',
            sequenceNumber: 1,
            applicationTitle: 'Application',
            isFeeRequired: false,
          },
        ],
      } as BulkActionPreviewResponseDto) as unknown as ReturnType<
        ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
      >,
    );
    patchDetailState({
      isFilterSelection: true,
      getFilters: { applicantName: 'Smith' },
      excludedEntryIds: new Set(['def']),
    });
    component.id = 'list-123';

    await component.onResultButtonClick();

    expect(
      entriesApiStub.applicationListEntryBulkActionPreview,
    ).toHaveBeenCalledWith({
      listId: 'list-123',
      applicationListEntryBulkActionPreviewRequestDto: {
        action: BulkActionType.RESULT_SELECTED,
        selection: {
          selectionType: BulkActionSelectionType.FILTER,
          filter: { applicantName: 'Smith' },
          excludedEntryIds: ['def'],
        },
      },
    });
  });

  it('reports the specific message when a bulk preview exceeds the row limit', async () => {
    entriesApiStub.applicationListEntryBulkActionPreview.mockReset();
    entriesApiStub.applicationListEntryBulkActionPreview.mockImplementationOnce(
      () => throwError(() => new HttpErrorResponse({ status: 413 })),
    );
    patchDetailState({ selectedIds: new Set(['abc']) });
    component.id = 'list-123';

    await component.onResultButtonClick();

    expect(vm().errorSummary).toEqual([
      {
        text: 'Affected rows exceeds 1050. Please reduce the number of rows selected',
      },
    ]);
  });

  it.each([
    BulkActionType.UPDATE_OFFICIALS,
    BulkActionType.RESULT_SELECTED,
    BulkActionType.UPDATE_FEE_DETAILS,
    BulkActionType.MOVE_ENTRIES,
    BulkActionType.PRINT_CONTINUOUS,
    BulkActionType.PRINT_PAGE,
  ])('uses the ALE-35 title for %s bulk preview errors', async (action) => {
    entriesApiStub.applicationListEntryBulkActionPreview.mockReset();
    entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: {
              type: 'ALE-35',
              title:
                'One or more application list entries do not belong to the application list',
              detail: 'invalid_entry_ids=[entry-1]',
            },
          }),
      ),
    );
    patchDetailState({ selectedIds: new Set(['entry-1', 'entry-2']) });
    component.id = 'list-123';

    const preview = await (
      component as unknown as BulkPreviewAccessor
    ).getBulkPreview(action);

    expect(preview).toBeNull();
    expect(
      entriesApiStub.applicationListEntryBulkActionPreview,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        applicationListEntryBulkActionPreviewRequestDto:
          expect.objectContaining({
            action,
          }),
      }),
    );
    expect(vm().errorSummary).toEqual([
      {
        text: 'One or more application list entries do not belong to the application list. Refresh the list and select the applications again.',
      },
    ]);
  });

  it('stops page printing when an ALE-35 preview error is returned', async () => {
    entriesApiStub.applicationListEntryBulkActionPreview.mockReset();
    entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: {
              type: 'ALE-35',
              title:
                'One or more application list entries do not belong to the application list',
              detail: 'invalid_entry_ids=[entry-1]',
            },
          }),
      ),
    );
    patchDetailState({ selectedIds: new Set(['entry-1', 'entry-2']) });
    component.id = 'list-123';

    await component.onPrintPageClick();

    expect(apiStub.printApplicationLists).not.toHaveBeenCalled();
    expect(vm().pdfLoading).toBe(false);
    expect(vm().errorSummary[0].text).toContain(
      'Refresh the list and select the applications again.',
    );
  });

  it('keeps detail-first text for other bulk preview errors', async () => {
    entriesApiStub.applicationListEntryBulkActionPreview.mockReset();
    entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: {
              type: 'ALE-OTHER',
              title: 'Other error title',
              detail: 'Other error detail',
            },
          }),
      ),
    );
    patchDetailState({ selectedIds: new Set(['entry-1']) });
    component.id = 'list-123';

    const preview = await (
      component as unknown as BulkPreviewAccessor
    ).getBulkPreview(BulkActionType.MOVE_ENTRIES);

    expect(preview).toBeNull();
    expect(vm().errorSummary).toEqual([{ text: 'Other error detail' }]);
  });

  it('onSearchStarted clears selection', () => {
    patchDetailState({
      rows: [{ id: 'abc', title: 'Visible row' }],
      totalEntries: 2,
      selectedIds: new Set(['abc']),
      selectedRows: [{ id: 'abc', title: 'Visible row' }],
      getFilters: { applicantName: 'Old' },
    });
    component.id = 'list-123';

    component.onSearchStarted({ applicantName: 'New' });

    expect(vm().selectedIds.size).toBe(0);
    expect(vm().selectedRows).toEqual([]);
    expect(vm().getFilters).toEqual({ applicantName: 'New' });
    expect(vm().isSelectingAll).toBe(false);
  });

  it('prefillFromApi: sets listRow when navigation state row is missing', () => {
    component.listRow = undefined;
    component['etag'] = '"etag-v2"';

    const dto = {
      id: 'list-123',
      date: '2026-03-01',
      time: '09:30:00',
      courtName: 'Bristol',
      description: 'Morning list',
      entriesCount: 4,
      status: 'OPEN',
      version: 7,
    } as unknown as ApplicationListGetDetailDto;

    component['prefillFromApi'](dto);
    dto.description = 'Changed source value';
    component.form.patchValue({ description: 'Changed form value' });

    expect(component.listRow).toEqual({
      id: 'list-123',
      date: '2026-03-01',
      time: '09:30',
      location: 'Bristol',
      description: 'Morning list',
      entries: 4,
      status: 'OPEN',
      deletable: true,
      etag: '"etag-v2"',
      rowVersion: '7',
    });
    expect(component.entryCount).toBe(4);
    expect(component.originalListDetail).toEqual({
      date: '2026-03-01',
      time: { hours: 9, minutes: 30 },
      description: 'Morning list',
      status: 'open',
      court: '',
      location: '',
      cja: '',
      duration: { hours: null, minutes: null },
    });
  });

  describe('onResultButtonClick', () => {
    it('shows an error and does not navigate when the preview has no rows', async () => {
      const navSpy = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      jest
        .spyOn(
          component as unknown as { getBulkPreview: jest.Mock },
          'getBulkPreview',
        )
        .mockResolvedValue({ entries: [] });

      await component.onResultButtonClick();

      expect(vm().errorSummary).toEqual([
        {
          text: 'No rows have been selected. If you believe this is in error, contact support',
        },
      ]);
      expect(navSpy).not.toHaveBeenCalled();
    });

    it('shows an error and does not navigate when no selected applications are eligible to result', async () => {
      const navSpy = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      jest
        .spyOn(
          component as unknown as { getBulkPreview: jest.Mock },
          'getBulkPreview',
        )
        .mockResolvedValue({
          eligibleCount: 0,
          entries: [
            {
              id: 'entry-1',
              sequenceNumber: 1,
              applicationTitle: 'Application',
              isFeeRequired: true,
            },
          ],
        });

      await component.onResultButtonClick();

      expect(vm().errorSummary).toEqual([
        {
          text: 'Cannot result application(s) that have already been resulted',
        },
      ]);
      expect(navSpy).not.toHaveBeenCalled();
    });

    it('shows an error and does not navigate when every selected application has already been resulted', async () => {
      const navSpy = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      jest
        .spyOn(
          component as unknown as { getBulkPreview: jest.Mock },
          'getBulkPreview',
        )
        .mockResolvedValue({
          eligibleCount: 1,
          entries: [
            {
              id: 'entry-1',
              sequenceNumber: 1,
              applicationTitle: 'Resulted application',
              isFeeRequired: true,
              isResulted: true,
              resulted: [],
            },
          ],
        });

      await component.onResultButtonClick();

      expect(vm().errorSummary).toEqual([
        {
          text: 'Cannot result application(s) that have already been resulted',
        },
      ]);
      expect(navSpy).not.toHaveBeenCalled();
    });

    it('navigates to result-selected with selected  applications', async () => {
      const router = TestBed.inject(Router);
      const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

      patchDetailState({
        selectedRows: [
          {
            sequenceNumber: 1,
            applicant: 'A',
            respondent: 'R',
            title: 'T1',
            resulted: 'Yes',
          },
          {
            sequenceNumber: 2,
            applicant: 'B',
            respondent: 'S',
            title: 'T2',
            resulted: 'No',
          },
        ],
      });

      jest
        .spyOn(
          component as unknown as { getBulkPreview: jest.Mock },
          'getBulkPreview',
        )
        .mockResolvedValue({
          eligibleCount: 2,
          ineligibleCount: 0,
          entries: [
            { id: 'entry-1', sequenceNumber: 1, applicationTitle: 'T1' },
            { id: 'entry-2', sequenceNumber: 2, applicationTitle: 'T2' },
          ],
        });

      await component.onResultButtonClick();

      expect(navSpy).toHaveBeenCalledTimes(1);

      expect(navSpy).toHaveBeenCalledWith(
        ['result-selected'],
        expect.objectContaining({
          state: {
            removedApplicationsWarning: false,
            resultingApplications: [
              {
                id: 'entry-1',
                sequenceNumber: 1,
                applicant: null,
                respondent: null,
                title: 'T1',
              },
              {
                id: 'entry-2',
                sequenceNumber: 2,
                applicant: null,
                respondent: null,
                title: 'T2',
              },
            ],
          },
        }),
      );
    });

    it('warns when already-resulted applications are removed from the selection', async () => {
      const router = TestBed.inject(Router);
      const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

      jest
        .spyOn(
          component as unknown as { getBulkPreview: jest.Mock },
          'getBulkPreview',
        )
        .mockResolvedValue({
          eligibleCount: 1,
          ineligibleCount: 1,
          entries: [
            {
              id: 'entry-1',
              sequenceNumber: 1,
              applicationTitle: 'Eligible application',
              isFeeRequired: true,
            },
            {
              id: 'entry-2',
              sequenceNumber: 2,
              applicationTitle: 'Already resulted application',
              isFeeRequired: true,
              isResulted: true,
              resulted: [],
            },
          ],
        });

      await component.onResultButtonClick();

      expect(navSpy).toHaveBeenCalledWith(
        ['result-selected'],
        expect.objectContaining({
          state: {
            removedApplicationsWarning: true,
            resultingApplications: [
              {
                id: 'entry-1',
                sequenceNumber: 1,
                applicant: null,
                respondent: null,
                title: 'Eligible application',
              },
            ],
          },
        }),
      );
    });
  });

  it.each([
    [
      'result-selected',
      'Result selected',
      BulkActionType.RESULT_SELECTED,
      'resultingApplications',
      'onResultButtonClick',
    ],
    [
      'move',
      'Move entries',
      BulkActionType.MOVE_ENTRIES,
      'entriesToMove',
      'onMoveButtonClick',
    ],
    [
      'update-officials',
      'Update officials',
      BulkActionType.UPDATE_OFFICIALS,
      'updateOfficialsApplications',
      'onUpdateOfficialsButtonClick',
    ],
    [
      'bulk-update-fee',
      'Update fee details',
      BulkActionType.UPDATE_FEE_DETAILS,
      'entriesToUpdateFee',
      'onUpdateFeeButtonClick',
    ],
  ] as const)(
    'previews all selected IDs before navigating when the %s button is clicked',
    async (path, label, action, stateKey, handler) => {
      const navigate = jest
        .spyOn(TestBed.inject(Router), 'navigate')
        .mockResolvedValue(true);
      const openAction = jest.spyOn(component, handler);
      const preview = new Subject<BulkActionPreviewResponseDto>();
      entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
        preview as unknown as ReturnType<
          ApplicationListEntriesApi['applicationListEntryBulkActionPreview']
        >,
      );
      const entryIds = ['entry-1', 'entry-2'];
      patchDetailState({
        rows: [{ id: 'entry-1', sequenceNumber: 1 }],
        selectedIds: new Set(entryIds),
        selectedRows: [{ id: 'entry-1', sequenceNumber: 1 }],
      });

      fixture.detectChanges();
      const page = fixture.nativeElement as HTMLElement;
      const button = Array.from(
        page.querySelectorAll<HTMLButtonElement>(
          'caption button.moj-button-menu__item[type="button"]',
        ),
      ).find((item) => item.textContent?.trim() === label);
      expect(button).toBeDefined();
      button?.click();

      expect(
        entriesApiStub.applicationListEntryBulkActionPreview,
      ).toHaveBeenCalledWith({
        listId: component.id,
        applicationListEntryBulkActionPreviewRequestDto: {
          action,
          selection: { selectionType: BulkActionSelectionType.IDS, entryIds },
        },
      });
      expect(navigate).not.toHaveBeenCalled();

      preview.next({
        action,
        limit: 1050,
        selectedCount: 2,
        eligibleCount: 2,
        ineligibleCount: 0,
        entryIds,
        entries: entryIds.map((id) => ({
          id,
          status: ApplicationListStatus.OPEN,
          isFeeRequired: true,
          isResulted: false,
        })),
      });
      preview.complete();
      await openAction.mock.results[0]?.value;

      expect(navigate).toHaveBeenCalledWith([path], {
        relativeTo: TestBed.inject(ActivatedRoute),
        state: expect.objectContaining({
          [stateKey]: entryIds.map((id) => expect.objectContaining({ id })),
        }),
      });
    },
  );

  it('can patch place fields state (sanity)', async () => {
    patchPlaceFieldsState({
      cjaSearch: 'ABC - Something',
      cja: [{ code: 'DEF' } as CriminalJusticeAreaGetDto],
    });
    await flushSignalEffects(fixture);

    // no assertion required; just ensures accessor doesn’t break
    expect(true).toBe(true);
  });
});
