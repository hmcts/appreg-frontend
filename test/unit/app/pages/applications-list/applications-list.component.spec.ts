import { HttpResponse } from '@angular/common/http';
import { LOCALE_ID, PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { ApplicationsList } from '@components/applications-list/applications-list.component';
import {
  ApplicationsListState,
  clearNotificationsPatch,
} from '@components/applications-list/util/applications-list.state';
import * as LoadQuery from '@components/applications-list/util/load-query';
import { APPLICATIONS_LIST_FORM_ERROR_MESSAGES } from '@constants/applications-list/applications-list.constants';
import {
  ApplicationListGetPrintDto,
  ApplicationListGetSummaryDto,
  ApplicationListPage,
  ApplicationListStatus,
  ApplicationListsApi,
  CourtLocationGetSummaryDto,
  CourtLocationsApi,
  CriminalJusticeAreaGetDto,
  CriminalJusticeAreasApi,
  GetApplicationListsRequestParams,
} from '@openapi';
import { recordsState } from '@services/applications-list/application-list-records.service';
import { ApplicationListSearchFormService } from '@services/applications-list/searchform/application-list-search-form.service';
import { PdfService } from '@services/pdf.service';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { PlaceFieldsState } from '@util/place-fields.base';
import { ApplicationListRow } from '@util/types/application-list/types';

const makePrintDto = (entries: unknown[] = []): ApplicationListGetPrintDto =>
  <ApplicationListGetPrintDto>{
    date: '2025-01-01',
    time: '10:00',
    entries,
  };

const makeApplicationListRow = (
  overrides: Partial<ApplicationListRow> = {},
): ApplicationListRow => ({
  id: 'abc-123',
  date: '2025-01-01',
  time: '10:00',
  location: 'Test Court',
  description: 'Test applications list',
  status: ApplicationListStatus.OPEN,
  entries: 1,
  ...overrides,
});

const applicationsListsApiMock: jest.Mocked<
  Pick<ApplicationListsApi, 'getApplicationLists' | 'printApplicationLists'>
> = {
  getApplicationLists: jest.fn().mockReturnValue(of({ content: [] })),
  printApplicationLists: jest.fn(),
};

// used by ReferenceDataFacade (unchanged)
const courtLocationsApiMock = {
  getCourtLocations: jest.fn().mockReturnValue(of({ content: [] })),
};
const cjaApiMock = {
  getCriminalJusticeAreas: jest.fn().mockReturnValue(of({ content: [] })),
};

class ReferenceDataFacadeStub implements Pick<
  ReferenceDataFacade,
  'courtLocations$' | 'cja$' | 'hasPlaceLoadError' | 'hasLoadError' | 'refresh'
> {
  courtLocations$ = of([] as CourtLocationGetSummaryDto[]);
  cja$ = of([] as CriminalJusticeAreaGetDto[]);
  hasLoadError = signal(false);
  hasPlaceLoadError = signal(false);
  refresh = jest.fn();
}

class PdfServiceStub implements Pick<
  PdfService,
  | 'generatePagedApplicationListPdf'
  | 'generateContinuousApplicationListsPdf'
  | 'previewContinuousApplicationLists'
> {
  generatePagedApplicationListPdf = jest.fn<
    Promise<void>,
    [unknown, { crestUrl?: string } | undefined]
  >();

  generateContinuousApplicationListsPdf = jest.fn<Promise<void>, [unknown[]]>();
  previewContinuousApplicationLists = jest.fn();
}

describe('List row actions', () => {
  it.each([0, 1])(
    'uses links for navigation and buttons for printing with %i entries',
    async (entries) => {
      const row = makeApplicationListRow({ entries });
      const { fixture } = createInstance('browser', [row]);
      await flushSignalEffects(fixture);
      const menu: HTMLElement = fixture.nativeElement.querySelector(
        'tbody .moj-button-menu',
      );
      const links = Array.from(menu.querySelectorAll('a'));
      expect(links.map((link) => link.getAttribute('href'))).toEqual(
        entries
          ? [
              '/applications-list/abc-123',
              '/applications-list/abc-123/preview',
              '/applications-list/abc-123/delete',
            ]
          : ['/applications-list/abc-123', '/applications-list/abc-123/delete'],
      );
      expect(links.every((link) => !link.hasAttribute('role'))).toBe(true);
      expect(
        Array.from(menu.querySelectorAll('button'), (button) =>
          button.textContent?.trim(),
        ),
      ).toEqual(entries ? ['Print page', 'Print continuous'] : []);
    },
  );

  it.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])(
    'preserves native link behaviour with %s',
    async (modifier) => {
      const { comp, navigateSpy } = createInstanceWithQuery({});
      navigateSpy.mockClear();
      const event = new MouseEvent('click', {
        [modifier]: true,
        cancelable: true,
      });
      const row = makeApplicationListRow();
      await comp.onOpenList(row, event);
      await comp.onDeleteClick(row, event);
      comp.onPreviewPrintContinuous(row, event);
      expect(event.defaultPrevented).toBe(false);
      expect(navigateSpy).not.toHaveBeenCalled();
    },
  );

  it('handles an ordinary link click once using the existing navigation', async () => {
    const { comp, navigateSpy } = createInstanceWithQuery({});
    const event = new MouseEvent('click', { cancelable: true });
    const scroll = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    navigateSpy.mockClear();
    await comp.onOpenList(makeApplicationListRow(), event);
    expect(event.defaultPrevented).toBe(true);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    scroll.mockRestore();
  });

  it('replaces the whole menu when entry availability changes after MOJ enhancement', async () => {
    const row = makeApplicationListRow({ entries: 0 });
    const { fixture, comp } = createInstance('browser', [row]);
    await flushSignalEffects(fixture);
    const original = fixture.nativeElement.querySelector(
      'tbody .moj-button-menu',
    );
    // MOJ moves the menu's child nodes, including Angular control-flow anchors.
    const wrapper = document.createElement('ul');
    while (original.firstChild) {
      wrapper.append(original.firstChild);
    }
    original.append(wrapper);

    patchRecordsState(comp, { rows: [{ ...row, entries: 1 }] });
    await flushSignalEffects(fixture);
    const updated = fixture.nativeElement.querySelector(
      'tbody .moj-button-menu',
    );
    expect(updated).not.toBe(original);
    expect(updated.querySelectorAll('button')).toHaveLength(2);
    expect(updated.querySelectorAll('a[href]')).toHaveLength(3);
    expect(updated.querySelector('ul')).toBeNull();
  });

  it.each([
    [ApplicationListStatus.CLOSED, 0, false],
    [ApplicationListStatus.CLOSED, 1, true],
    [ApplicationListStatus.OPEN, 0, true],
    [ApplicationListStatus.OPEN, 1, true],
  ])(
    'shows actions for %s lists with %i entries: %s',
    async (status, entries, expected) => {
      const { fixture } = createInstance('browser', [
        makeApplicationListRow({ status, entries }),
      ]);
      await flushSignalEffects(fixture);
      const menu = fixture.nativeElement.querySelector(
        'tbody .moj-button-menu',
      );
      expect(!!menu).toBe(expected);
      const actions = Array.from(
        fixture.nativeElement.querySelectorAll('tbody .moj-button-menu__item'),
        (button: HTMLElement) =>
          button.textContent?.replace(/\s+/g, ' ').trim(),
      );
      if (entries === 0) {
        expect(actions).toEqual(
          status === ApplicationListStatus.OPEN ? ['Open', 'Delete'] : [],
        );
      } else {
        expect(actions).toEqual(
          expect.arrayContaining([
            'Print page',
            'Print continuous',
            'Preview print cont (opens in a new window)',
          ]),
        );
      }
    },
  );
});

describe('HTML continuous preview', () => {
  afterEach(() => jest.restoreAllMocks());

  const mockWindow = () => {
    const preview = {
      document: document.implementation.createHTMLDocument(),
      closed: false,
      focus: jest.fn(),
    };
    const open = jest
      .spyOn(window, 'open')
      .mockReturnValue(preview as unknown as Window);
    return { preview, open };
  };

  it.each([ApplicationListStatus.OPEN, ApplicationListStatus.CLOSED])(
    'opens the independent preview route in the same named window for %s lists',
    (status) => {
      const { comp, api, pdf } = createInstance();
      const { preview, open } = mockWindow();
      comp.onPreviewPrintContinuous(makeApplicationListRow({ status }));
      comp.onPreviewPrintContinuous(
        makeApplicationListRow({ id: 'next', status }),
      );

      expect(open).toHaveBeenCalledTimes(2);
      expect(open).toHaveBeenNthCalledWith(
        1,
        '/applications-list/abc-123/preview',
        'appreg-print-cont-preview',
        expect.any(String),
      );
      expect(open).toHaveBeenNthCalledWith(
        2,
        '/applications-list/next/preview',
        'appreg-print-cont-preview',
        expect.any(String),
      );
      expect(preview.focus).toHaveBeenCalledTimes(2);
      expect(api.printApplicationLists).not.toHaveBeenCalled();
      expect(pdf.previewContinuousApplicationLists).not.toHaveBeenCalled();
      expect(pdf.generateContinuousApplicationListsPdf).not.toHaveBeenCalled();
      expect(comp.vm().pdfLoading).toBe(false);
    },
  );

  it('reports blocked popups without requesting data', () => {
    const { comp, api, showInlineSpy } = createInstance();
    jest.spyOn(window, 'open').mockReturnValue(null);
    comp.onPreviewPrintContinuous(makeApplicationListRow());
    expect(showInlineSpy).toHaveBeenCalledWith(
      'Allow popups for this site to preview print cont.',
    );
    expect(api.printApplicationLists).not.toHaveBeenCalled();
  });

  it.each(['server', 'empty', 'invalid', 'loading'])(
    'does not open a preview when %s',
    (reason) => {
      const { comp, api } = createInstance(
        reason === 'server' ? 'server' : 'browser',
      );
      const { open } = mockWindow();
      if (reason === 'loading') {
        patchUIState(comp, { pdfLoading: true });
      }
      comp.onPreviewPrintContinuous(
        makeApplicationListRow({
          entries: reason === 'empty' ? 0 : 1,
          id: reason === 'invalid' ? '' : 'abc-123',
        }),
      );
      expect(open).not.toHaveBeenCalled();
      expect(api.printApplicationLists).not.toHaveBeenCalled();
    },
  );
});

const getUIFlagState = (component: ApplicationsList) => component.vm();
const getRecordsState = (component: ApplicationsList) =>
  component.storedRecordsVm();

type AppListSignalStateAccessor = {
  appListSignalState: { patch: (p: Partial<ApplicationsListState>) => void };
};

type PrintRequestSignalAccessor = {
  printRequest: { set: (request: unknown) => void };
};

type AppListRecordsStateAccessor = {
  storedRecordsState: { patch: (p: Partial<recordsState>) => void };
};

type PlaceFieldsStateAccessor = {
  signalState: { patch: (p: Partial<PlaceFieldsState>) => void };
};

const patchPlaceState = (
  component: ApplicationsList,
  patch: Partial<PlaceFieldsState>,
): void => {
  (component as unknown as PlaceFieldsStateAccessor).signalState.patch(patch);
};

const patchUIState = (
  component: ApplicationsList,
  patch: Partial<ApplicationsListState>,
): void => {
  (component as unknown as AppListSignalStateAccessor).appListSignalState.patch(
    patch,
  );
};

const patchRecordsState = (
  component: ApplicationsList,
  patch: Partial<recordsState>,
): void => {
  (
    component as unknown as AppListRecordsStateAccessor
  ).storedRecordsState.patch(patch);
};

const flushSignalEffects = async (
  fixture?: ComponentFixture<ApplicationsList>,
): Promise<void> => {
  if (fixture) {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return;
  }
  await Promise.resolve();
};

/**
 * Helper to build the component. Accepts:
 *  - platformId: 'browser' | 'server'
 *  - rows: optional seed for this.rows (useful for onPrintContinuous tests)
 */
function createInstance(
  platformId: 'browser' | 'server' = 'browser',
  rows: ApplicationListRow[] = [],
  placeLoadError = false,
  allResourceLoadError = false,
) {
  const api: { printApplicationLists: jest.Mock } = {
    printApplicationLists: jest.fn(),
  };

  const pdf = new PdfServiceStub();
  const refFacade = new ReferenceDataFacadeStub();
  refFacade.hasPlaceLoadError.set(placeLoadError);
  refFacade.hasLoadError.set(allResourceLoadError);

  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [ApplicationsList],
    providers: [
      { provide: LOCALE_ID, useValue: 'en-GB' },
      provideRouter([]),
      { provide: PLATFORM_ID, useValue: platformId },
      { provide: ApplicationListsApi, useValue: api },
      { provide: ReferenceDataFacade, useValue: refFacade },
      { provide: PdfService, useValue: pdf },
    ],
  });

  const fixture = TestBed.createComponent(ApplicationsList);
  const comp = fixture.componentInstance;
  fixture.detectChanges();

  patchRecordsState(comp, { rows });

  const showInlineSpy = jest.fn();
  (comp as unknown as { showInline: (m: string) => void }).showInline =
    showInlineSpy;

  const patchSpy = jest.spyOn(
    (comp as unknown as AppListSignalStateAccessor).appListSignalState,
    'patch',
  );

  const storedPatchSpy = jest.spyOn(
    (comp as unknown as AppListRecordsStateAccessor).storedRecordsState,
    'patch',
  );

  return {
    comp,
    api,
    pdf,
    patchSpy,
    storedPatchSpy,
    showInlineSpy,
    fixture,
    refFacade,
  };
}

function createInstanceWithQuery(
  query: Record<string, string | null | undefined>,
  platformId: 'browser' | 'server' = 'browser',
) {
  const queryParamMap = convertToParamMap(query);
  const routeStub: Partial<ActivatedRoute> = {
    queryParamMap: of(queryParamMap),
    snapshot: {
      queryParamMap,
    } as ActivatedRoute['snapshot'],
  };

  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [ApplicationsList],
    providers: [
      { provide: LOCALE_ID, useValue: 'en-GB' },
      provideRouter([]),
      { provide: PLATFORM_ID, useValue: platformId },
      { provide: ActivatedRoute, useValue: routeStub },
      { provide: ApplicationListsApi, useValue: applicationsListsApiMock },
      { provide: CourtLocationsApi, useValue: courtLocationsApiMock },
      { provide: CriminalJusticeAreasApi, useValue: cjaApiMock },
    ],
  });

  const fixture = TestBed.createComponent(ApplicationsList);
  const comp = fixture.componentInstance;

  const router = TestBed.inject(Router);
  const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

  fixture.detectChanges(); // triggers ngOnInit

  return { fixture, comp, routeStub, router, navigateSpy };
}

function submitEvent(value: string | null = 'search'): {
  e: SubmitEvent;
  preventDefault: jest.Mock;
} {
  const preventDefault = jest.fn();
  const btn =
    value === null
      ? null
      : Object.assign(document.createElement('button'), { value });

  const e = {
    preventDefault,
    submitter: btn,
  } as unknown as SubmitEvent;

  return { e, preventDefault };
}

describe('ApplicationsList - open list scroll position', () => {
  it('scrolls to the top only after opening a search result successfully', async () => {
    const { comp, navigateSpy } = createInstanceWithQuery({});
    const row = makeApplicationListRow();
    const scroll = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    const navigation = comp.onOpenList(row);

    expect(navigateSpy).toHaveBeenCalledWith(['/applications-list', row.id], {
      state: { row },
    });
    expect(scroll).not.toHaveBeenCalled();
    await navigation;
    expect(scroll).toHaveBeenCalledWith(0, 0);
    scroll.mockRestore();
  });

  it('does not scroll if navigation is cancelled', async () => {
    const { comp, navigateSpy } = createInstanceWithQuery({});
    navigateSpy.mockResolvedValue(false);
    const scroll = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    await comp.onOpenList(makeApplicationListRow());
    expect(scroll).not.toHaveBeenCalled();
    scroll.mockRestore();
  });

  it('does not access browser scrolling during server rendering', async () => {
    const { comp } = createInstanceWithQuery({}, 'server');
    const scroll = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    await comp.onOpenList(makeApplicationListRow());
    expect(scroll).not.toHaveBeenCalled();
    scroll.mockRestore();
  });
});

describe('ApplicationsList - delete navigation', () => {
  it('shows a rejected navigation error in the summary', async () => {
    const { comp, fixture, navigateSpy } = createInstanceWithQuery({});
    const row = makeApplicationListRow();
    navigateSpy.mockRejectedValue(new Error('Delete confirmation unavailable'));

    await comp.onDeleteClick(row);
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith(
      ['/applications-list', row.id, 'delete'],
      { state: { listRow: row } },
    );
    expect(comp.vm().deleteInvalid).toBe(true);
    expect(comp.vm().errorSummary).toEqual([
      { text: 'Delete confirmation unavailable' },
    ]);
    expect(fixture.nativeElement.textContent).toContain(
      'Delete confirmation unavailable',
    );
    expect(comp.submitAttempt()).toBe(1);
  });

  it('shows a summary when navigation is cancelled', async () => {
    const { comp, fixture, navigateSpy } = createInstanceWithQuery({});
    navigateSpy.mockResolvedValue(false);

    await comp.onDeleteClick(makeApplicationListRow());
    fixture.detectChanges();

    expect(comp.vm().deleteInvalid).toBe(true);
    expect(comp.vm().errorSummary).toEqual([
      {
        text: 'Unable to open the delete confirmation. Please refresh your page and try again.',
      },
    ]);
    expect(fixture.nativeElement.textContent).toContain(
      'Unable to open the delete confirmation. Please refresh your page and try again.',
    );
  });
});

describe('ApplicationsList - delete flash query param', () => {
  it('shows a reference data error summary and refreshes after rendering', async () => {
    const { fixture, refFacade } = createInstance('browser', [], true);
    await fixture.whenStable();

    expect(refFacade.refresh).toHaveBeenCalledTimes(1);

    expect(fixture.nativeElement.textContent).toContain('There is a problem');
    expect(fixture.nativeElement.textContent).toContain(
      'Failed to load reference data',
    );
  });

  it('ignores an application-title-only reference error', async () => {
    const { fixture, refFacade } = createInstance('browser', [], false, true);
    await fixture.whenStable();

    expect(refFacade.refresh).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).not.toContain(
      'Failed to load reference data',
    );
  });

  it('delete=success -> sets deleteDone and clears params', async () => {
    const { fixture, comp, routeStub, navigateSpy } = createInstanceWithQuery({
      delete: 'success',
    });

    await flushSignalEffects(fixture);

    expect(getUIFlagState(comp).deleteDone).toBe(true);
    expect(getUIFlagState(comp).deleteInvalid).toBe(false);
    expect(getUIFlagState(comp).errorSummary).toEqual([]);

    expect(navigateSpy).toHaveBeenCalledWith([], {
      relativeTo: routeStub as ActivatedRoute,
      queryParams: { delete: null, code: null },
      replaceUrl: true,
    });
  });

  it('delete=error&code=412 -> uses statusSummary(412) and clears params', async () => {
    const { comp, fixture, routeStub, navigateSpy } = createInstanceWithQuery({
      delete: 'error',
      code: '412',
    });

    await flushSignalEffects(fixture);

    expect(getUIFlagState(comp).deleteDone).toBe(false);
    expect(getUIFlagState(comp).deleteInvalid).toBe(true);

    expect(getUIFlagState(comp).errorSummary.length).toBeGreaterThan(0);

    expect(navigateSpy).toHaveBeenCalledWith([], {
      relativeTo: routeStub as ActivatedRoute,
      queryParams: { delete: null, code: null },
      replaceUrl: true,
    });
  });

  it('delete=error with no code -> defaults to 500', async () => {
    const { comp, fixture } = createInstanceWithQuery({
      delete: 'error',
    });

    await flushSignalEffects(fixture);

    expect(getUIFlagState(comp).deleteInvalid).toBe(true);
    expect(getUIFlagState(comp).errorSummary.length).toBeGreaterThan(0);
  });

  it('no delete param -> does nothing and does not navigate', async () => {
    const { comp, fixture, navigateSpy } = createInstanceWithQuery({});

    await flushSignalEffects(fixture);

    expect(getUIFlagState(comp).deleteDone).toBe(false);
    expect(getUIFlagState(comp).deleteInvalid).toBe(false);
    expect(getUIFlagState(comp).errorSummary).toEqual([]);
    expect(navigateSpy).not.toHaveBeenCalled();
  });
});

describe('ApplicationsList – search', () => {
  let fixture: ComponentFixture<ApplicationsList>;
  let component: ApplicationsList;
  let service: { getApplicationLists: jest.Mock };

  beforeEach(async () => {
    // Build a correctly-typed page body
    const pageBody /* : ApplicationListPage */ = {
      content: [],
      totalPages: 0,
      totalElements: 0,
      pageNumber: 0,
      pageSize: 25,
    } as unknown as ApplicationListPage;

    applicationsListsApiMock.getApplicationLists.mockReset();

    // Return an HttpResponse<T>, which is assignable to HttpEvent<T>
    applicationsListsApiMock.getApplicationLists.mockReturnValue(
      of(
        new HttpResponse<ApplicationListPage>({
          status: 200,
          body: pageBody,
        }),
      ),
    );

    await TestBed.configureTestingModule({
      imports: [ApplicationsList],
      providers: [
        { provide: LOCALE_ID, useValue: 'en-GB' },
        provideRouter([]),
        { provide: ApplicationListsApi, useValue: applicationsListsApiMock },
        { provide: CourtLocationsApi, useValue: courtLocationsApiMock },
        { provide: CriminalJusticeAreasApi, useValue: cjaApiMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ApplicationsList);
    component = fixture.componentInstance;

    // Only needed if you still want a typed handle for direct assertions:
    service = TestBed.inject(ApplicationListsApi) as unknown as {
      getApplicationLists: jest.Mock;
    };

    patchRecordsState(component, { pageSize: 25, currentPage: 1 });
    fixture.detectChanges();
  });

  const pageStub = (
    content: ReadonlyArray<Partial<ApplicationListGetSummaryDto>>,
    extras?: Partial<ApplicationListPage>,
    pageNumber = 0,
    pageSize = 25,
  ): ApplicationListPage => ({
    pageNumber,
    pageSize,
    totalElements: 134,
    totalPages: 6,
    first: pageNumber === 0,
    last: false,
    elementsOnPage: content.length,
    sort: {},
    content: content as ApplicationListGetSummaryDto[],
    ...extras,
  });

  it.each(['success', 'failure'])(
    'blocks Clear search until the lists search finishes with %s',
    async (outcome) => {
      const response = new Subject<ApplicationListPage>();
      service.getApplicationLists.mockReturnValue(response);
      const root: HTMLElement = fixture.nativeElement;
      const clear = root.querySelector<HTMLButtonElement>(
        'form .govuk-button-group button[type="button"]',
      )!;
      component.form.controls.status.setValue(ApplicationListStatus.OPEN);

      root.querySelector<HTMLButtonElement>('#search')!.click();
      await flushSignalEffects(fixture);

      expect(clear.disabled).toBe(true);
      clear.click();
      expect(component.form.controls.status.value).toBe(
        ApplicationListStatus.OPEN,
      );

      if (outcome === 'success') {
        response.next(
          pageStub([{ id: 'list-1', status: ApplicationListStatus.OPEN }]),
        );
        response.complete();
      } else {
        response.error(new Error('Search failed'));
      }
      await flushSignalEffects(fixture);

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

  it('labels the list population radio group', () => {
    const legend = fixture.nativeElement.querySelector(
      'app-radio-group fieldset legend',
    ) as HTMLLegendElement | null;

    expect(legend?.textContent?.trim()).toBe('Lists to show');
  });

  it('announces total matches and then no results without focusing the empty banner', async () => {
    service.getApplicationLists.mockReturnValue(
      of(pageStub([], { totalElements: 134 })),
    );
    component.loadApplicationsLists();
    await flushSignalEffects(fixture);
    expect(component.searchStatus()).toBe('134 results found.');
    service.getApplicationLists.mockReturnValue(
      of(pageStub([], { totalElements: 0 })),
    );
    component.loadApplicationsLists();
    await flushSignalEffects(fixture);
    expect(component.searchStatus()).toBe('No results found.');
    component.clearSearch();
    expect(component.searchStatus()).toBe('');
  });

  it('merges filter when hasParams=true', async () => {
    jest.spyOn(LoadQuery, 'loadQuery').mockReturnValue({
      status: ApplicationListStatus.OPEN,
      courtLocationCode: 'LOC1',
    });

    service.getApplicationLists.mockReturnValue(of(pageStub([])));

    applicationsListsApiMock.getApplicationLists.mockClear();
    component.loadApplicationsLists();
    await flushSignalEffects(fixture);
    const args = service.getApplicationLists.mock
      .calls[0][0] as GetApplicationListsRequestParams;
    expect(args.filter).toEqual({
      status: ApplicationListStatus.OPEN,
      courtLocationCode: 'LOC1',
    });
  });

  it('formats date as YYYY-MM-DD and trims time to HH:mm', async () => {
    service.getApplicationLists.mockReturnValue(
      of(
        pageStub([
          {
            id: 'x1',
            date: '2025-09-17',
            time: '14:05:33.000Z',
            location: 'Court A',
            description: 'Desc',
            entriesCount: 7,
            status: ApplicationListStatus.OPEN,
          },
        ]),
      ),
    );
    component.loadApplicationsLists();
    await flushSignalEffects(fixture);
    expect(getRecordsState(component).rows).toHaveLength(1);
    expect(getRecordsState(component).rows[0].date).toBe('2025-09-17');
    expect(getRecordsState(component).rows[0].time).toBe('14:05');
    expect(getRecordsState(component).rows[0].entries).toBe(7);
  });

  it('sets totals from page response', async () => {
    service.getApplicationLists.mockReturnValue(
      of(pageStub([], { totalElements: 10, totalPages: 2 })),
    );

    component.loadApplicationsLists();
    await flushSignalEffects(fixture);
    expect(getRecordsState(component).totalPages).toBe(2);
  });

  it('handles backend error: clears rows, zeros totals, sets submitted and searchErrors', async () => {
    service.getApplicationLists.mockReturnValue(
      throwError(() => new Error('Request failed')),
    );
    patchUIState(component, {
      searchErrors: [],
    });
    patchRecordsState(component, {
      rows: [
        {
          id: 'keep',
          date: '2025-01-01',
          time: '10:00',
          location: '',
          description: '',
          entries: 0,
          status: ApplicationListStatus.OPEN,
        },
      ],
      totalPages: 3,
      submitted: false,
    });
    component.loadApplicationsLists();
    await flushSignalEffects(fixture);
    expect(getRecordsState(component).rows).toHaveLength(0);
    expect(getRecordsState(component).totalPages).toBe(0);
    expect(getRecordsState(component).submitted).toBe(true);
    expect(getUIFlagState(component).searchErrors[0]).toEqual({
      id: 'search',
      text: 'Request failed',
    });
  });

  it('includes filter object when hasParams=true even if partial', async () => {
    jest.spyOn(LoadQuery, 'loadQuery').mockReturnValue({
      status: ApplicationListStatus.CLOSED,
    });

    service.getApplicationLists.mockReturnValue(of(pageStub([])));
    component.loadApplicationsLists();
    await flushSignalEffects(fixture);
    const args = service.getApplicationLists.mock
      .calls[0][0] as GetApplicationListsRequestParams;
    expect(args.filter).toEqual({ status: 'CLOSED' });
  });

  it('maps the selected open status into the application lists request filter', async () => {
    jest.spyOn(LoadQuery, 'loadQuery').mockRestore();
    component.form.controls.status.setValue('open');

    service.getApplicationLists.mockReturnValue(of(pageStub([])));

    component.loadApplicationsLists();
    await flushSignalEffects(fixture);

    const args = service.getApplicationLists.mock
      .calls[0][0] as GetApplicationListsRequestParams;
    expect(args.filter).toEqual({ status: ApplicationListStatus.OPEN });
  });

  it('submits the status selected through the rendered dropdown', async () => {
    jest.spyOn(LoadQuery, 'loadQuery').mockRestore();
    service.getApplicationLists.mockReturnValue(of(pageStub([])));

    const statusSelect = fixture.debugElement.query(By.css('#status'))
      .nativeElement as HTMLSelectElement;
    statusSelect.value = 'open';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const { e } = submitEvent('search');
    component.onSubmit(e);
    await flushSignalEffects(fixture);

    const args = service.getApplicationLists.mock
      .calls[0][0] as GetApplicationListsRequestParams;
    expect(component.form.controls.status.value).toBe('open');
    expect(args.filter).toEqual({ status: ApplicationListStatus.OPEN });
  });

  it('submits the status selected through the rendered dropdown on native form submit', async () => {
    jest.spyOn(LoadQuery, 'loadQuery').mockRestore();
    service.getApplicationLists.mockReturnValue(of(pageStub([])));

    const statusSelect = fixture.debugElement.query(By.css('#status'))
      .nativeElement as HTMLSelectElement;
    statusSelect.value = 'open';
    statusSelect.dispatchEvent(new Event('change', { bubbles: true }));

    const form = fixture.debugElement.query(By.css('form'))
      .nativeElement as HTMLFormElement;
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true }));
    await flushSignalEffects(fixture);

    const args = service.getApplicationLists.mock
      .calls[0][0] as GetApplicationListsRequestParams;
    expect(component.form.controls.status.value).toBe('open');
    expect(args.filter).toEqual({ status: ApplicationListStatus.OPEN });
  });

  it('onSortChange stores the UI sort key, resets to page 0, and reloads data', () => {
    const loadSpy = jest
      .spyOn(component, 'loadApplicationsLists')
      .mockImplementation(() => undefined);
    patchRecordsState(component, { currentPage: 4 });

    component.onSortChange({ key: 'entries', direction: 'desc' });

    expect(getUIFlagState(component).sortField).toEqual({
      key: 'entries',
      direction: 'desc',
    });
    expect(getRecordsState(component).currentPage).toBe(0);
    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it('caches columns and refreshes them when applied sort restrictions change', () => {
    patchUIState(component, {
      appliedFilters: { status: ApplicationListStatus.OPEN },
    });
    const columns = component.columns;
    expect(component.columns).toBe(columns);

    component.form.controls.court.setValue('123');
    expect(component.columns).toBe(columns);

    patchUIState(component, { isLoading: true });
    expect(component.columns).toBe(columns);
    patchRecordsState(component, { currentPage: 2 });
    expect(component.columns).toBe(columns);
    patchUIState(component, { isLoading: false });
    expect(component.columns).toBe(columns);

    patchUIState(component, { appliedFilters: {} });
    expect(component.columns).not.toBe(columns);
    expect(
      component.columns.find((column) => column.field === 'status'),
    ).not.toEqual(expect.objectContaining({ sortable: false }));

    patchUIState(component, { appliedFilters: { courtLocationCode: '123' } });
    expect(
      component.columns.find((column) => column.field === 'location'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(component.columns).toBe(component.columns);
  });

  it('disables status sorting when a status filter is selected', () => {
    patchUIState(component, {
      appliedFilters: { status: ApplicationListStatus.OPEN },
    });

    expect(
      component.columns.find((column) => column.field === 'status'),
    ).toEqual(expect.objectContaining({ sortable: false }));
  });

  it('disables sorting for exact filters but keeps partial search columns sortable', () => {
    patchUIState(component, {
      appliedFilters: {
        date: '2026-10-01',
        courtLocationCode: '123',
        description: 'morning',
        otherLocationDescription: 'annex',
      },
    });

    expect(component.disabledSortColumns).toEqual(['date', 'location']);
    expect(component.columns.find((column) => column.field === 'date')).toEqual(
      expect.objectContaining({ sortable: false }),
    );
    expect(
      component.columns.find((column) => column.field === 'location'),
    ).toEqual(expect.objectContaining({ sortable: false }));
    expect(
      component.columns.find((column) => column.field === 'description'),
    ).not.toEqual(expect.objectContaining({ sortable: false }));
  });

  it('keeps location sorting enabled when a draft court filter is selected before searching', () => {
    component.form.controls.court.setValue('123');

    expect(component.disabledSortColumns).toEqual([]);
    expect(
      component.columns.find((column) => column.field === 'location'),
    ).not.toEqual(expect.objectContaining({ sortable: false }));
  });

  it('ignores status sort changes when a status filter is selected', () => {
    const loadSpy = jest
      .spyOn(component, 'loadApplicationsLists')
      .mockImplementation(() => undefined);
    patchRecordsState(component, { currentPage: 4 });
    patchUIState(component, {
      sortField: { key: 'date', direction: 'desc' },
      appliedFilters: { status: ApplicationListStatus.OPEN },
    });

    component.onSortChange({ key: 'status', direction: 'asc' });

    expect(getUIFlagState(component).sortField).toEqual({
      key: 'date',
      direction: 'desc',
    });
    expect(getRecordsState(component).currentPage).toBe(4);
    expect(loadSpy).not.toHaveBeenCalled();
  });

  it('ignores location sort changes when an exact court filter is selected', () => {
    const loadSpy = jest
      .spyOn(component, 'loadApplicationsLists')
      .mockImplementation(() => undefined);
    patchRecordsState(component, { currentPage: 4 });
    patchUIState(component, {
      sortField: { key: 'date', direction: 'desc' },
      appliedFilters: { courtLocationCode: '123' },
    });

    component.onSortChange({ key: 'location', direction: 'asc' });

    expect(getUIFlagState(component).sortField).toEqual({
      key: 'date',
      direction: 'desc',
    });
    expect(getRecordsState(component).currentPage).toBe(4);
    expect(loadSpy).not.toHaveBeenCalled();
  });

  it('uses applied filters rather than draft form values when sorting', () => {
    const loadSpy = jest
      .spyOn(component, 'loadApplicationsLists')
      .mockImplementation(() => undefined);
    patchUIState(component, { appliedFilters: {} });
    component.form.controls.court.setValue('123');

    component.onSortChange({ key: 'location', direction: 'asc' });

    expect(loadSpy).toHaveBeenCalledWith({});
  });

  it('maps the stored UI sort key to the backend sort param when loading', async () => {
    jest.spyOn(LoadQuery, 'loadQuery').mockReturnValue({
      status: ApplicationListStatus.OPEN,
    });

    patchUIState(component, {
      sortField: { key: 'entries', direction: 'desc' },
    });

    service.getApplicationLists.mockReturnValue(of(pageStub([])));

    component.loadApplicationsLists();
    await flushSignalEffects(fixture);

    const args = service.getApplicationLists.mock
      .calls[0][0] as GetApplicationListsRequestParams;
    expect(args.sort).toEqual(['entriesCount,desc']);
  });

  describe('onSubmit', () => {
    it('submits the selected open status as an application lists request filter', async () => {
      jest.spyOn(LoadQuery, 'loadQuery').mockRestore();
      component.form.controls.status.setValue('open');
      service.getApplicationLists.mockReturnValue(of(pageStub([])));

      const { e } = submitEvent('search');
      component.onSubmit(e);
      await flushSignalEffects(fixture);

      const args = service.getApplicationLists.mock
        .calls[0][0] as GetApplicationListsRequestParams;
      expect(args.filter).toEqual({ status: ApplicationListStatus.OPEN });
    });

    it('disables conflicting date inputs and restores them on clear', () => {
      component.form.controls.date.setValue('2026-01-10');
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector('#dateFrom-day').disabled,
      ).toBe(true);
      component.clearSearch();
      component.form.controls.dateFrom?.setValue('2026-01-10');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#date-day').disabled).toBe(
        true,
      );
      component.clearSearch();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#date-day').disabled).toBe(
        false,
      );
      expect(
        fixture.nativeElement.querySelector('#dateFrom-day').disabled,
      ).toBe(false);
    });

    it('reports an incomplete range and opens advanced search', () => {
      const load = jest.spyOn(component, 'loadApplicationsLists');
      component.form.controls.dateFrom?.setValue('2026-01-10');
      component.onSubmit(submitEvent('search').e);
      expect(load).not.toHaveBeenCalled();
      expect(component.searchFormState().isAdvancedSearch).toBe(true);
      expect(component.searchSummaryItems()).toContainEqual({
        id: 'dateTo',
        href: '#dateTo-day',
        text: 'Enter a To Date',
      });
    });

    it('preserves restored date ranges for pagination', () => {
      const range = { dateFrom: '2026-01-10', dateTo: '2026-01-01' };
      TestBed.inject(ApplicationListSearchFormService).patchState(range);
      component.restoreFormValues();
      expect(component.form.controls.date.disabled).toBe(true);
      expect(component.form.getRawValue()).toEqual(
        expect.objectContaining(range),
      );
      patchUIState(component, { appliedFilters: range });
      const load = jest
        .spyOn(component, 'loadApplicationsLists')
        .mockImplementation(() => undefined);
      component.onPageChange(1);
      expect(load).toHaveBeenCalledWith(range);
    });

    it('collects date/time validation errors and does not run search', () => {
      const spy = jest.spyOn(component, 'loadApplicationsLists');

      component.form.controls.date.setValue('2000-15-54');

      component.form.controls.date.setErrors({
        dateInvalid: true,
        dateErrorText: 'Enter a valid date',
      });

      component.form.controls.time.setErrors({
        durationInvalid: true,
        durationErrorText: 'Enter a valid time',
      });

      const { e, preventDefault } = submitEvent('search');
      component.onSubmit(e);

      expect(preventDefault).toHaveBeenCalled();
      expect(getRecordsState(component).submitted).toBe(true);
      expect(component.searchSummaryItems()).toEqual([
        { href: '#date', id: 'date', text: 'Enter a valid date' },
        {
          href: '#time-hours',
          id: 'time',
          text: 'Enter a valid time between 00:00 and 23:59',
        },
      ]);
      expect(spy).not.toHaveBeenCalled();
    });

    it('preserves existing results and pagination when validation fails', () => {
      const existingRows = [
        {
          id: 'keep',
          date: '2025-01-01',
          time: '10:00',
          location: 'Court A',
          description: 'Existing list',
          entries: 2,
          status: ApplicationListStatus.OPEN,
        },
      ] as ApplicationListRow[];

      patchRecordsState(component, {
        rows: existingRows,
        totalPages: 4,
      });

      component.form.controls.date.setErrors({
        dateInvalid: true,
        dateErrorText: 'Enter a valid date',
      });

      const spy = jest.spyOn(component, 'loadApplicationsLists');

      const { e } = submitEvent('search');
      component.onSubmit(e);

      expect(getRecordsState(component).rows).toEqual(existingRows);
      expect(getRecordsState(component).totalPages).toBe(4);
      expect(spy).not.toHaveBeenCalled();
    });

    it('preserves the submitted date error in the field and summary during pagination', async () => {
      service.getApplicationLists.mockReturnValue(
        of(pageStub([{ id: 'list-1', status: ApplicationListStatus.OPEN }])),
      );
      const { e } = submitEvent('search');
      component.onSubmit(e);
      await flushSignalEffects(fixture);

      const root: HTMLElement = fixture.nativeElement;
      const day = root.querySelector<HTMLInputElement>('#date-day')!;
      day.value = '1';
      day.dispatchEvent(new Event('input', { bubbles: true }));
      component.onSubmit(e);
      fixture.detectChanges();
      const errors = component.searchSummaryItems();
      expect(errors).toContainEqual(expect.objectContaining({ id: 'date' }));
      expect(root.querySelector('#date-error')?.textContent).toContain(
        'Enter month and year',
      );

      component.onPageChange(2);
      await flushSignalEffects(fixture);
      expect(service.getApplicationLists).toHaveBeenLastCalledWith(
        expect.objectContaining({ pageNumber: 2 }),
        undefined,
        undefined,
        expect.anything(),
      );
      expect(component.searchSummaryItems()).toEqual(errors);
      expect(
        root.querySelector('app-error-summary a[href="#date"]'),
      ).not.toBeNull();
      expect(root.querySelector('#date-error')?.textContent).toContain(
        'Enter month and year',
      );

      component.clearSearch();
      fixture.detectChanges();
      expect(component.searchSummaryItems()).toEqual([]);
      expect(root.querySelector('#date-error')).toBeNull();
    });

    it('calls loadApplicationsLists for search action when no validation errors', () => {
      const spy = jest
        .spyOn(component, 'loadApplicationsLists')
        .mockImplementation(() => undefined);

      component.form.controls.date.setValue('2025-12-15');
      component.form.controls.date.setErrors(null);
      component.form.controls.time.setErrors(null);

      patchRecordsState(component, { currentPage: 3 });

      const { e, preventDefault } = submitEvent('search');
      component.onSubmit(e);

      expect(preventDefault).toHaveBeenCalled();
      expect(getRecordsState(component).submitted).toBe(true);
      expect(getUIFlagState(component).isSearch).toBe(true);
      expect(getRecordsState(component).currentPage).toBe(0);
      expect(spy).toHaveBeenCalledWith({ date: '2025-12-15' });
    });

    it('defaults action to "search" when submitter is missing', () => {
      const spy = jest
        .spyOn(component, 'loadApplicationsLists')
        .mockImplementation(() => undefined);

      component.form.controls.date.setValue('2025-12-15');
      component.form.controls.date.setErrors(null);
      component.form.controls.time.setErrors(null);

      const { e } = submitEvent(null);
      component.onSubmit(e);

      expect(spy).toHaveBeenCalledWith({ date: '2025-12-15' });
    });

    it('blocks search and shows cjaNotFound when typed CJA is not a valid code', () => {
      const spy = jest
        .spyOn(component, 'loadApplicationsLists')
        .mockImplementation(() => undefined);

      // Ensure date/time validators aren't blocking for other reasons
      component.form.controls.date.setErrors(null);
      component.form.controls.time.setErrors(null);

      // User typed "dhhs"
      patchPlaceState(component, {
        cjaSearch: 'dhhs',
        cja: [
          { code: '01', description: 'Area 01' },
          { code: '02', description: 'Area 02' },
        ],
      });

      // Suggestions component has put the typed text into the form control
      component.form.controls.cja.setValue('dhhs');

      const { e } = submitEvent('search');
      component.onSubmit(e);

      expect(component.searchSummaryItems()).toEqual([
        {
          href: '#cja',
          id: 'cja',
          text: APPLICATIONS_LIST_FORM_ERROR_MESSAGES.cja.cjaNotFound,
        },
      ]);
      expect(spy).not.toHaveBeenCalled();
    });

    it('allows search when CJA code exists in reference data', () => {
      const spy = jest
        .spyOn(component, 'loadApplicationsLists')
        .mockImplementation(() => undefined);

      component.form.controls.date.setErrors(null);
      component.form.controls.time.setErrors(null);

      patchPlaceState(component, {
        cjaSearch: '01 - Area 01',
        cja: [{ code: '01', description: 'Area 01' }],
      });

      // Selected/entered code is valid
      component.form.controls.cja.setValue('01');

      const { e } = submitEvent('search');
      component.onSubmit(e);

      expect(getUIFlagState(component).searchErrors).toEqual([]);
      expect(spy).toHaveBeenCalledWith({ cjaCode: '01' });
    });
  });
});

describe('ApplicationsList.onPrintPage', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('returns early when id is falsy', () => {
    const { comp, api, pdf, patchSpy } = createInstance('browser');
    patchSpy.mockClear();

    comp.onPrintPage({ id: '', entries: 1 } as ApplicationListRow);

    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());
    expect(api.printApplicationLists).not.toHaveBeenCalled();
    expect(pdf.generatePagedApplicationListPdf).not.toHaveBeenCalled();
  });

  it.each([
    ['missing row', undefined],
    ['entries count', { id: 'abc-123' }],
  ])('returns early when %s is unavailable', (_label, row) => {
    const { comp, api, pdf, patchSpy, showInlineSpy } =
      createInstance('browser');
    patchSpy.mockClear();

    comp.onPrintPage(row as ApplicationListRow);

    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());
    expect(showInlineSpy).not.toHaveBeenCalled();
    expect(api.printApplicationLists).not.toHaveBeenCalled();
    expect(pdf.generatePagedApplicationListPdf).not.toHaveBeenCalled();
    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('shows an inline error and does not request a zero-entry list', () => {
    const { comp, api, pdf, patchSpy, showInlineSpy } =
      createInstance('browser');
    patchSpy.mockClear();

    comp.onPrintPage(makeApplicationListRow({ entries: 0 }));

    expect(showInlineSpy).toHaveBeenCalledWith('No entries available to print');
    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());
    expect(api.printApplicationLists).not.toHaveBeenCalled();
    expect(pdf.generatePagedApplicationListPdf).not.toHaveBeenCalled();
    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('clears errors and calls API with transferCache: false', async () => {
    const { comp, api, patchSpy, fixture } = createInstance('browser');
    patchSpy.mockClear();

    const dto = makePrintDto([]);
    api.printApplicationLists.mockReturnValue(of([dto]));

    comp.onPrintPage({ id: 'abc-123', entries: 1 } as ApplicationListRow);
    await flushSignalEffects(fixture);

    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());

    expect(api.printApplicationLists).toHaveBeenCalledTimes(1);
    expect(api.printApplicationLists.mock.calls[0][0]).toEqual({
      bulkGetApplicationListEntriesRequestDto: { listIds: ['abc-123'] },
    });
    expect(api.printApplicationLists.mock.calls[0][1]).toBeUndefined();
    expect(api.printApplicationLists.mock.calls[0][2]).toBeUndefined();
    expect(api.printApplicationLists.mock.calls[0][3]).toEqual({
      transferCache: false,
    });
  });

  it('shows inline message when there are no entries', async () => {
    const { comp, api, pdf, showInlineSpy, fixture } =
      createInstance('browser');

    const dto = makePrintDto([]);
    api.printApplicationLists.mockReturnValue(of([dto]));

    comp.onPrintPage({ id: 'abc-123', entries: 1 } as ApplicationListRow);
    await flushSignalEffects(fixture);

    expect(showInlineSpy).toHaveBeenCalledWith('No entries available to print');
    expect(pdf.generatePagedApplicationListPdf).not.toHaveBeenCalled();
    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('clears the loader when the API returns multiple print DTOs', async () => {
    const { comp, api, fixture } = createInstance('browser');
    api.printApplicationLists.mockReturnValue(
      of([makePrintDto([{}]), makePrintDto([{}])]),
    );

    comp.onPrintPage(makeApplicationListRow());
    await flushSignalEffects(fixture);

    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('clears the loader when a print request has no mode', async () => {
    const { comp, api, fixture } = createInstance('browser');
    api.printApplicationLists.mockReturnValue(of([makePrintDto([{}])]));
    patchUIState(comp, { pdfLoading: true });

    (comp as unknown as PrintRequestSignalAccessor).printRequest.set({
      body: {
        bulkGetApplicationListEntriesRequestDto: { listIds: ['abc-123'] },
      },
    });
    await flushSignalEffects(fixture);

    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('generates PDF on the browser when entries exist', async () => {
    const { comp, api, pdf, fixture } = createInstance('browser');

    // include at least one entry so the component proceeds to generate the PDF
    const dto = makePrintDto([{}]);

    // ensure the mock is typed like the real method’s return
    api.printApplicationLists.mockReturnValue(of([dto]));

    comp.onPrintPage({ id: 'abc-123', entries: 1 } as ApplicationListRow);
    await flushSignalEffects(fixture);

    expect(pdf.generatePagedApplicationListPdf).toHaveBeenCalledTimes(1);
    expect(pdf.generatePagedApplicationListPdf).toHaveBeenCalledWith([dto], {
      crestUrl: '/assets/govuk-crest.png',
    });
  });

  it('keeps pdfLoading true until page PDF generation completes', async () => {
    const { comp, api, pdf, fixture } = createInstance('browser');
    const dto = makePrintDto([{}]);
    api.printApplicationLists.mockReturnValue(of([dto]));

    let resolvePdf: (() => void) | undefined;
    pdf.generatePagedApplicationListPdf.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        resolvePdf = resolve;
      }),
    );

    comp.onPrintPage({ id: 'abc-123', entries: 1 } as ApplicationListRow);
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    expect(getUIFlagState(comp).pdfLoading).toBe(true);

    resolvePdf?.();
    await flushSignalEffects(fixture);

    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('does not generate PDF on the server platform', async () => {
    const { comp, api, pdf, fixture } = createInstance('server');

    const dto = makePrintDto([]);
    api.printApplicationLists.mockReturnValue(of([dto]));

    comp.onPrintPage({ id: 'abc-123', entries: 1 } as ApplicationListRow);
    await flushSignalEffects(fixture);

    expect(pdf.generatePagedApplicationListPdf).not.toHaveBeenCalled();
  });

  it('maps API errors to the generic print banner', async () => {
    const { comp, api, showInlineSpy, fixture } = createInstance('browser');

    api.printApplicationLists.mockReturnValue(
      throwError(() => ({ status: 404 })),
    );

    comp.onPrintPage({ id: 'abc-123', entries: 1 } as ApplicationListRow);
    await flushSignalEffects(fixture);

    expect(showInlineSpy).toHaveBeenCalledWith('Unable to generate PDF.');
    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('maps non-404 errors to generic banner', async () => {
    const { comp, api, showInlineSpy, fixture } = createInstance('browser');

    api.printApplicationLists.mockReturnValue(
      throwError(() => ({ status: 500 })),
    );

    comp.onPrintPage({ id: 'abc-123', entries: 1 } as ApplicationListRow);
    await flushSignalEffects(fixture);

    expect(showInlineSpy).toHaveBeenCalledWith('Unable to generate PDF.');
  });
});

describe('ApplicationsList.onPrintContinuous', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('returns early on non-browser platform', async () => {
    const { comp, api, pdf, patchSpy, showInlineSpy, fixture } =
      createInstance('server');
    patchSpy.mockClear();

    comp.onPrintContinuous(
      { id: 'abc-123', entries: 1 } as ApplicationListRow,
      false,
    );
    await flushSignalEffects(fixture);

    expect(patchSpy).not.toHaveBeenCalled();
    expect(api.printApplicationLists).not.toHaveBeenCalled();
    expect(pdf.generateContinuousApplicationListsPdf).not.toHaveBeenCalled();
    expect(showInlineSpy).not.toHaveBeenCalled();
  });

  it('returns early when id is falsy', () => {
    const { comp, api, pdf, patchSpy, showInlineSpy } =
      createInstance('browser');
    patchSpy.mockClear();

    comp.onPrintContinuous({ id: '', entries: 1 } as ApplicationListRow, false);

    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());
    expect(api.printApplicationLists).not.toHaveBeenCalled();
    expect(pdf.generateContinuousApplicationListsPdf).not.toHaveBeenCalled();
    expect(showInlineSpy).not.toHaveBeenCalled();
  });

  it.each([
    ['missing row', undefined],
    ['entries count', { id: 'abc-123' }],
  ])('returns early when %s is unavailable', (_label, row) => {
    const { comp, api, pdf, patchSpy, showInlineSpy } =
      createInstance('browser');
    patchSpy.mockClear();

    comp.onPrintContinuous(row as ApplicationListRow, false);

    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());
    expect(showInlineSpy).not.toHaveBeenCalled();
    expect(api.printApplicationLists).not.toHaveBeenCalled();
    expect(pdf.generateContinuousApplicationListsPdf).not.toHaveBeenCalled();
    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('shows an inline error and does not request a zero-entry list', () => {
    const { comp, api, pdf, patchSpy, showInlineSpy } =
      createInstance('browser');
    patchSpy.mockClear();

    comp.onPrintContinuous(makeApplicationListRow({ entries: 0 }), false);

    expect(showInlineSpy).toHaveBeenCalledWith('No entries available to print');
    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());
    expect(api.printApplicationLists).not.toHaveBeenCalled();
    expect(pdf.generateContinuousApplicationListsPdf).not.toHaveBeenCalled();
    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('clears errors and calls API with transferCache: false', async () => {
    const { comp, api, patchSpy, fixture } = createInstance('browser');
    patchSpy.mockClear();

    const dto = makePrintDto([{ a: 1 }]);
    api.printApplicationLists.mockReturnValue(of([dto]));

    comp.onPrintContinuous(
      { id: 'abc-123', entries: 1 } as ApplicationListRow,
      false,
    );
    await flushSignalEffects(fixture);

    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());

    expect(api.printApplicationLists).toHaveBeenCalledTimes(1);
    expect(api.printApplicationLists.mock.calls[0][0]).toEqual({
      bulkGetApplicationListEntriesRequestDto: { listIds: ['abc-123'] },
    });
    expect(api.printApplicationLists.mock.calls[0][1]).toBeUndefined();
    expect(api.printApplicationLists.mock.calls[0][2]).toBeUndefined();
    expect(api.printApplicationLists.mock.calls[0][3]).toEqual({
      transferCache: false,
    });
  });

  it('shows inline message when there are no entries', async () => {
    const { comp, api, pdf, showInlineSpy, fixture } =
      createInstance('browser');

    api.printApplicationLists.mockReturnValue(of([makePrintDto([])]));

    comp.onPrintContinuous(
      { id: 'abc-123', entries: 1 } as ApplicationListRow,
      false,
    );
    await flushSignalEffects(fixture);

    expect(showInlineSpy).toHaveBeenCalledWith('No entries available to print');
    expect(pdf.generateContinuousApplicationListsPdf).not.toHaveBeenCalled();
    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('clears the loader when the API returns multiple print DTOs', async () => {
    const { comp, api, fixture } = createInstance('browser');
    api.printApplicationLists.mockReturnValue(
      of([makePrintDto([{}]), makePrintDto([{}])]),
    );

    comp.onPrintContinuous(makeApplicationListRow(), false);
    await flushSignalEffects(fixture);

    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });

  it('generates PDF on the browser when entries exist', async () => {
    const { comp, api, pdf, fixture } = createInstance('browser');

    const dto = makePrintDto([{}]);
    api.printApplicationLists.mockReturnValue(of([dto]));

    comp.onPrintContinuous(
      { id: 'abc-123', entries: 1 } as ApplicationListRow,
      false,
    );
    await flushSignalEffects(fixture);

    expect(pdf.generateContinuousApplicationListsPdf).toHaveBeenCalledTimes(1);
    expect(pdf.generateContinuousApplicationListsPdf).toHaveBeenCalledWith(
      [dto],
      false,
    );
  });

  it('shows a generic error if PDF generation rejects', async () => {
    const { comp, api, pdf, showInlineSpy, fixture } =
      createInstance('browser');

    const dto = makePrintDto([{ x: 1 }]);
    api.printApplicationLists.mockReturnValue(of([dto]));
    pdf.generateContinuousApplicationListsPdf.mockRejectedValueOnce(
      new Error('pdf fail'),
    );

    comp.onPrintContinuous(
      { id: 'abc-123', entries: 1 } as ApplicationListRow,
      false,
    );
    await flushSignalEffects(fixture);

    expect(api.printApplicationLists).toHaveBeenCalledTimes(1);
    expect(pdf.generateContinuousApplicationListsPdf).toHaveBeenCalledTimes(1);
    expect(showInlineSpy).toHaveBeenCalledWith('Unable to generate PDF.');
    expect(getUIFlagState(comp).pdfLoading).toBe(false);
  });
});

describe('ApplicationsList.clearSearch', () => {
  it('clears state, errors and resets forms', () => {
    const { comp, patchSpy, storedPatchSpy } = createInstance('browser');

    patchUIState(comp, {
      isSearch: true,
    });
    patchRecordsState(comp, {
      rows: [{ id: 'x' } as ApplicationListRow],
    });

    const searchForm = comp as unknown as {
      searchForm: {
        reset: jest.Mock;
        state: () => Record<string, unknown>;
      };
    };

    searchForm.searchForm.reset = jest.fn();
    searchForm.searchForm.state = jest.fn(() => ({ status: 'OPEN' }));

    const formResetSpy = jest.spyOn(comp.form, 'reset');

    comp.clearSearch();

    expect(patchSpy).toHaveBeenCalledWith(clearNotificationsPatch());
    expect(patchSpy).toHaveBeenCalledWith({
      isSearch: false,
      appliedFilters: {},
    });

    expect(storedPatchSpy).toHaveBeenCalledWith({ submitted: false, rows: [] });

    expect(searchForm.searchForm.reset).toHaveBeenCalled();
    expect(formResetSpy).toHaveBeenCalled();
    expect(formResetSpy.mock.calls[0][0]).toEqual({ status: 'OPEN' });
  });
});

describe('ApplicationsList date rendering', () => {
  it('renders formatted date in the table instead of raw ISO text', async () => {
    const { comp, fixture } = createInstance('browser');

    patchRecordsState(comp, {
      rows: [
        {
          id: 'list-1',
          date: '2025-01-09',
          time: '10:00',
          location: 'Court A',
          description: 'List description',
          entries: 2,
          status: ApplicationListStatus.OPEN,
        },
      ],
    });

    await flushSignalEffects(fixture);

    const firstDateCell = fixture.nativeElement.querySelector(
      'tbody tr th.govuk-table__header',
    ) as HTMLElement | null;

    expect(
      firstDateCell
        ?.querySelector('.contextual-date__date')
        ?.textContent?.trim(),
    ).toBe('9 Jan 2025');
    expect(
      firstDateCell?.querySelector('.contextual-date__age')?.textContent,
    ).toMatch(/\d+ days ago/);
    expect(
      firstDateCell?.querySelector('.contextual-date--red'),
    ).not.toBeNull();
    expect(firstDateCell?.textContent).not.toContain('2025-01-09');
    expect(
      firstDateCell?.classList.contains('app-sortable-table__cell--nowrap'),
    ).toBe(true);
  });
});
