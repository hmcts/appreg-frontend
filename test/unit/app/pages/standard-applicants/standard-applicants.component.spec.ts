import {
  HttpHeaders,
  HttpResponse,
  provideHttpClient,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { axe } from 'jest-axe';
import { Observable, Subject, of, throwError } from 'rxjs';

import { DateInputComponent } from '@components/date-input/date-input.component';
import { StandardApplicants } from '@components/standard-applicants/standard-applicants.component';
import { APPLICATIONS_LIST_ERROR_MESSAGES } from '@constants/applications-list/applications-list.constants';
import { PdfService } from '@core/services/pdf.service';
import {
  StandardApplicantPage,
  StandardApplicantPrintDto,
  StandardApplicantsApi,
} from '@openapi';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import { StandardApplicantsSearchFormService } from '@services/standard-applicants/standard-applicants-search-form.service';
import { StandardApplicantsSearchStateService } from '@services/standard-applicants/standard-applicants-search-state.service';

const flushSignalEffects = async (
  fixture: ComponentFixture<StandardApplicants>,
): Promise<void> => {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
};

describe('Standard applicant generated export client', () => {
  it.each(['code,asc', 'code,desc', 'name,desc'])(
    'sends the selected sort %s in the actual HTTP request',
    (sort) => {
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          StandardApplicantsApi,
        ],
      });
      const http = TestBed.inject(HttpTestingController);
      const params = { code: 'ss', sort: [sort] };
      TestBed.inject(StandardApplicantsApi)
        .standardApplicantsExport(params)
        .subscribe();

      const request = http.expectOne((req) =>
        req.url.endsWith('/standard-applicants/export'),
      );
      expect(request.request.method).toBe('GET');
      expect(request.request.params.get('code')).toBe('ss');
      expect(request.request.params.getAll('sort')).toEqual([sort]);
      request.flush('Applicant Code');
      http.verify();
    },
  );
});

describe('StandardApplicantsComponent', () => {
  let component: StandardApplicants;
  let fixture: ComponentFixture<StandardApplicants>;
  let searchForm: StandardApplicantsSearchFormService;
  let searchState: StandardApplicantsSearchStateService;

  function typeSuggestion(
    id: 'code' | 'name',
    value: string,
  ): HTMLInputElement {
    const input = fixture.debugElement.query(By.css(`#${id}`))
      .nativeElement as HTMLInputElement;
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    return input;
  }

  const referenceDataStub = {
    standardApplicants: signal<
      ReturnType<ReferenceDataFacade['standardApplicants']>
    >([]),
    hasStandardApplicantLoadError: signal(false),
    refresh: jest.fn(),
  } satisfies Pick<
    ReferenceDataFacade,
    'standardApplicants' | 'hasStandardApplicantLoadError' | 'refresh'
  >;
  const getStandardApplicantsMock = jest.fn<
    Observable<StandardApplicantPage>,
    Parameters<
      (
        requestParameters?: Parameters<
          StandardApplicantsApi['getStandardApplicants']
        >[0],
        observe?: 'body',
        reportProgress?: boolean,
        options?: Parameters<StandardApplicantsApi['getStandardApplicants']>[3],
      ) => Observable<StandardApplicantPage>
    >
  >();
  const standardApplicantsExportMock = jest.fn<
    Observable<HttpResponse<string>>,
    Parameters<
      (
        requestParameters?: Parameters<
          StandardApplicantsApi['standardApplicantsExport']
        >[0],
        observe?: 'response',
        reportProgress?: boolean,
        options?: Parameters<
          StandardApplicantsApi['standardApplicantsExport']
        >[3],
      ) => Observable<HttpResponse<string>>
    >
  >();
  const printStandardApplicantsMock = jest.fn<
    Observable<StandardApplicantPrintDto>,
    Parameters<
      (
        requestParameters?: Parameters<
          StandardApplicantsApi['printStandardApplicants']
        >[0],
      ) => Observable<StandardApplicantPrintDto>
    >
  >();
  const generateStandardApplicantsPdfMock = jest.fn<
    Promise<void>,
    [StandardApplicantPrintDto]
  >();
  const apiStub: Pick<
    StandardApplicantsApi,
    | 'getStandardApplicants'
    | 'standardApplicantsExport'
    | 'printStandardApplicants'
  > = {
    getStandardApplicants:
      getStandardApplicantsMock as unknown as StandardApplicantsApi['getStandardApplicants'],
    standardApplicantsExport:
      standardApplicantsExportMock as unknown as StandardApplicantsApi['standardApplicantsExport'],
    printStandardApplicants:
      printStandardApplicantsMock as unknown as StandardApplicantsApi['printStandardApplicants'],
  };
  const pdfServiceStub: Pick<PdfService, 'generateStandardApplicantsPdf'> = {
    generateStandardApplicantsPdf: generateStandardApplicantsPdfMock,
  };

  beforeEach(async () => {
    referenceDataStub.hasStandardApplicantLoadError.set(false);
    referenceDataStub.standardApplicants.set([]);
    getStandardApplicantsMock.mockReset();
    standardApplicantsExportMock.mockReset();
    printStandardApplicantsMock.mockReset();
    generateStandardApplicantsPdfMock.mockReset();
    getStandardApplicantsMock.mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 0,
        content: [],
        elementsOnPage: 0,
        totalPages: 0,
      }),
    );
    standardApplicantsExportMock.mockReturnValue(
      of(
        new HttpResponse({
          body: 'code,name\nSA01,Applicant Org\n',
          headers: new HttpHeaders({
            'content-type': 'text/csv;charset=utf-8',
          }),
          status: 200,
        }),
      ),
    );
    printStandardApplicantsMock.mockReturnValue(
      of({
        reportTitle: 'Standard Applicants',
        searchCriteria: {
          code: 'SA01',
          name: null,
          addressLine1: null,
          from: null,
          to: null,
        },
        generatedAt: '2026-01-01T00:00:00Z',
        recordCount: 1,
        applicants: [{} as StandardApplicantPrintDto['applicants'][number]],
      }),
    );
    generateStandardApplicantsPdfMock.mockResolvedValue();

    await TestBed.configureTestingModule({
      imports: [StandardApplicants],
      providers: [
        provideRouter([]),
        { provide: StandardApplicantsApi, useValue: apiStub },
        { provide: PdfService, useValue: pdfServiceStub },
        { provide: ReferenceDataFacade, useValue: referenceDataStub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StandardApplicants);
    component = fixture.componentInstance;
    searchForm = TestBed.inject(StandardApplicantsSearchFormService);
    searchState = TestBed.inject(StandardApplicantsSearchStateService);
    await flushSignalEffects(fixture);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('retries a failed suggestions load when the page opens', async () => {
    referenceDataStub.hasStandardApplicantLoadError.set(true);
    const reopenedFixture = TestBed.createComponent(StandardApplicants);

    await flushSignalEffects(reopenedFixture);

    expect(referenceDataStub.refresh).toHaveBeenCalledTimes(1);
  });

  it('retries a failed suggestions load on search and still submits the filters', async () => {
    referenceDataStub.hasStandardApplicantLoadError.set(true);
    component.form.controls.code.setValue('SA01');

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(referenceDataStub.refresh).toHaveBeenCalledTimes(1);
    expect(getStandardApplicantsMock.mock.lastCall?.[0]).toMatchObject({
      code: 'SA01',
    });
  });

  it('filters and selects codes and names independently', async () => {
    referenceDataStub.standardApplicants.set([
      { code: 'SA10', name: 'Test organisation' },
      { code: 'SA20', name: 'Test organisation' },
      { code: 'SA30' },
    ]);
    const options = (id: string) =>
      fixture.debugElement.queryAll(By.css(`#${id}-listbox [role="option"]`));

    const code = typeSuggestion('code', 'sa3');
    expect(
      options('code').map((option) => option.nativeElement.textContent.trim()),
    ).toEqual(['SA30']);
    code.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }),
    );
    code.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }),
    );
    fixture.detectChanges();
    expect(code.value).toBe('SA30');
    expect(component.form.getRawValue()).toMatchObject({
      code: 'SA30',
      name: '',
    });

    const name = typeSuggestion('name', 'org');
    expect(
      options('name').map((option) => option.nativeElement.textContent.trim()),
    ).toEqual(['Test organisation']);
    options('name')[0].nativeElement.click();
    fixture.detectChanges();
    expect(name.value).toBe('Test organisation');
    expect(component.form.getRawValue()).toMatchObject({
      code: 'SA30',
      name: 'Test organisation',
    });

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);
    expect(referenceDataStub.refresh).not.toHaveBeenCalled();
    expect(getStandardApplicantsMock.mock.lastCall?.[0]).toMatchObject({
      code: 'SA30',
      name: 'Test organisation',
    });

    component.clearSearch();
    fixture.detectChanges();
    expect(code.value).toBe('');
    expect(name.value).toBe('');
  });

  it('submits typed code and name filters without selecting suggestions', async () => {
    referenceDataStub.standardApplicants.set([
      { code: 'SA10', name: 'Test organisation' },
    ]);
    typeSuggestion('code', 'sa');
    typeSuggestion('name', 'org');

    fixture.debugElement
      .query(By.css('button[type="submit"]'))
      .nativeElement.click();
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock.mock.lastCall?.[0]).toMatchObject({
      code: 'sa',
      name: 'org',
    });
  });

  it('does not render table or pagination before first search', () => {
    expect(fixture.debugElement.query(By.css('app-sortable-table'))).toBeNull();
    expect(fixture.debugElement.query(By.css('app-pagination'))).toBeNull();
  });

  it('restores saved form values and reruns the saved search on init', async () => {
    searchForm.setState({
      date: '2024-01-01',
      code: 'SA01',
      name: 'Applicant Org',
    });
    searchState.setState({
      hasSearched: true,
      currentPage: 1,
      pageSize: 10,
      sortField: { key: 'name', direction: 'desc' },
      appliedFilters: {
        from: '2025-03-12',
        to: '2025-03-12',
        code: 'SA01',
        name: 'Applicant Org',
      },
    });

    fixture = TestBed.createComponent(StandardApplicants);
    component = fixture.componentInstance;
    await flushSignalEffects(fixture);

    expect(component.form.getRawValue()).toEqual({
      date: '2024-01-01',
      code: 'SA01',
      name: 'Applicant Org',
    });
    expect(
      fixture.debugElement.query(By.css('input#code')).nativeElement.value,
    ).toBe('SA01');
    expect(
      fixture.debugElement.query(By.css('input#name')).nativeElement.value,
    ).toBe('Applicant Org');
    expect(getStandardApplicantsMock).toHaveBeenCalledWith(
      {
        code: 'SA01',
        name: 'Applicant Org',
        from: '2025-03-12',
        to: '2025-03-12',
        pageNumber: 1,
        pageSize: 10,
        sort: ['name,desc'],
      },
      'body',
      false,
      {
        transferCache: true,
      },
    );
  });

  it('defaults to today in UK time and allows a date-only search', async () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/London',
    }).format(new Date());
    expect(component.form.controls.date.value).toBe(today);
    expect(
      fixture.nativeElement
        .querySelector('app-date-input legend')
        .textContent.trim(),
    ).toBe('Active on');
    expect(getStandardApplicantsMock).not.toHaveBeenCalled();
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);
    expect(getStandardApplicantsMock.mock.lastCall?.[0]).toEqual({
      from: today,
      to: today,
      pageNumber: 0,
      pageSize: 10,
      sort: ['code,asc'],
    });
    expect((await axe(fixture.nativeElement)).violations).toEqual([]);
    component.form.controls.date.setValue('2024-01-01');
    component.clearSearch();
    expect(component.form.controls.date.value).toBe(today);
  });

  it.each([
    ['', '', '', 'Enter day, month and year'],
    ['1', '', '2025', 'Enter month'],
    ['31', '2', '2025', 'Enter a valid date'],
  ])(
    'rejects %s/%s/%s with a linked date error',
    async (day, month, year, message) => {
      const date = fixture.debugElement.query(By.directive(DateInputComponent))
        .componentInstance as DateInputComponent;
      date.dateForm.setValue({ day, month, year });
      component.onSubmit(new SubmitEvent('submit'));
      await flushSignalEffects(fixture);
      expect(getStandardApplicantsMock).not.toHaveBeenCalled();
      expect(component.vm().searchErrors).toContainEqual({
        id: 'date',
        href: '#active-on-day',
        text: message,
      });
      expect(
        fixture.nativeElement.querySelector('#active-on-error').textContent,
      ).toContain(message);
    },
  );

  it('submits search and requests first page with trimmed filters', async () => {
    component.form.patchValue({
      code: '  ABC  ',
      name: '  Test Applicant  ',
    });

    component.form.controls.date.setValue('2025-03-12');
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock).toHaveBeenCalledWith(
      {
        code: 'ABC',
        name: 'Test Applicant',
        from: '2025-03-12',
        to: '2025-03-12',
        pageNumber: 0,
        pageSize: 10,
        sort: ['code,asc'],
      },
      'body',
      false,
      {
        transferCache: true,
      },
    );
  });

  it('keeps Search disabled until the standard applicants request completes', async () => {
    const response = new Subject<StandardApplicantPage>();
    getStandardApplicantsMock.mockReturnValue(response);
    component.form.patchValue({ code: 'ABC' });

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    const searchButton = fixture.nativeElement.querySelector(
      'form button[type="submit"]',
    ) as HTMLButtonElement;
    expect(searchButton.disabled).toBe(true);

    response.next({
      pageNumber: 0,
      pageSize: 10,
      totalElements: 0,
      elementsOnPage: 0,
      totalPages: 0,
      content: [],
    });
    await flushSignalEffects(fixture);

    expect(searchButton.disabled).toBe(false);
  });

  it('shows validation errors and prevents submit when filters exceed max lengths', async () => {
    component.form.patchValue({
      code: '12345678901',
      name: 'x'.repeat(101),
    });

    getStandardApplicantsMock.mockClear();

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock).not.toHaveBeenCalled();
    expect(component.vm().searchErrors).toHaveLength(2);
    expect(component.vm().searchErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'code',
          text: 'Code must be 10 characters or fewer',
          href: '#code',
        }),
        expect.objectContaining({
          id: 'name',
          text: 'Standard applicant name must be 100 characters or fewer',
          href: '#name',
        }),
      ]),
    );

    const errorMessages = fixture.debugElement
      .queryAll(By.css('.govuk-error-message'))
      .map((debugEl) => debugEl.nativeElement.textContent.trim());

    expect(errorMessages).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Code must be 10 characters or fewer'),
        expect.stringContaining(
          'Standard applicant name must be 100 characters or fewer',
        ),
      ]),
    );
  });

  it('renders table after first search and shows no-data message for empty results', async () => {
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(
      fixture.debugElement.query(By.css('app-sortable-table')),
    ).toBeTruthy();
    expect(fixture.debugElement.query(By.css('app-pagination'))).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('.app-sortable-table__empty')
        ?.textContent,
    ).toContain('No results found.');
  });

  it('keeps the table mounted while a sort request is in flight when rows already exist', async () => {
    const inFlightResponse = new Subject<StandardApplicantPage>();

    getStandardApplicantsMock.mockReturnValueOnce(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 1,
        content: [
          {
            code: 'SA01',
            applicant: {
              organisation: {
                name: 'Applicant Org',
                contactDetails: { addressLine1: '1 Test Street' },
              },
            },
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
        elementsOnPage: 1,
        totalPages: 1,
      }),
    );

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    const caption = fixture.nativeElement.querySelector('caption');
    expect(caption.textContent.trim()).toBe('Standard applicants');
    expect(caption.classList.contains('govuk-visually-hidden')).toBe(true);
    expect(caption.querySelector('button')).toBeNull();
    const actions = fixture.nativeElement.querySelector('[tableActions]');
    expect(actions).not.toBeNull();
    expect(actions.closest('table')).toBeNull();
    expect(actions.textContent).toContain('Export CSV');
    expect(actions.querySelector('h2').textContent.trim()).toBe(
      'Standard applicants',
    );
    expect(actions.querySelector('.table-caption__actions')).not.toBeNull();

    getStandardApplicantsMock.mockReturnValueOnce(inFlightResponse);

    component.onSortChange({ key: 'name', direction: 'desc' });
    fixture.detectChanges();

    const table = fixture.debugElement.query(By.css('app-sortable-table'));
    expect(table).toBeTruthy();
    expect(table.componentInstance.loading()).toBe(true);

    inFlightResponse.next({
      pageNumber: 0,
      pageSize: 10,
      totalElements: 1,
      content: [
        {
          code: 'SA01',
          applicant: {
            organisation: {
              name: 'Applicant Org',
              contactDetails: { addressLine1: '1 Test Street' },
            },
          },
          startDate: '2026-01-01',
          endDate: '2026-12-31',
        },
      ],
      elementsOnPage: 1,
      totalPages: 1,
    });
    inFlightResponse.complete();
    await flushSignalEffects(fixture);

    expect(
      fixture.debugElement.query(By.css('app-sortable-table')),
    ).toBeTruthy();
  });

  it('keeps existing results visible when validation errors are shown', async () => {
    getStandardApplicantsMock.mockReturnValueOnce(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 1,
        content: [
          {
            code: 'SA01',
            applicant: {
              organisation: {
                name: 'Applicant Org',
                contactDetails: { addressLine1: '1 Test Street' },
              },
            },
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
        elementsOnPage: 1,
        totalPages: 1,
      }),
    );

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    component.form.patchValue({
      name: 'x'.repeat(101),
    });

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(component.vm().searchErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'name',
          text: 'Standard applicant name must be 100 characters or fewer',
          href: '#name',
        }),
      ]),
    );
    expect(
      fixture.debugElement.query(By.css('app-error-summary')),
    ).toBeTruthy();
    expect(
      fixture.debugElement.query(By.css('app-sortable-table')),
    ).toBeTruthy();
  });

  it('clears filters, results, pagination and errors when Clear search is clicked', async () => {
    getStandardApplicantsMock.mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 1,
        content: [
          {
            code: 'SA01',
            applicant: {
              organisation: {
                name: 'Applicant Org',
                contactDetails: { addressLine1: '1 Test Street' },
              },
            },
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
        elementsOnPage: 1,
        totalPages: 4,
      }),
    );

    component.form.patchValue({
      code: 'SA01',
      name: 'Applicant Org',
    });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    component.form.patchValue({
      name: 'x'.repeat(101),
    });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(component.vm().hasSearched).toBe(true);
    expect(component.vm().rows).toHaveLength(1);
    expect(component.vm().searchErrors).toHaveLength(1);

    const clearButton = fixture.debugElement.query(
      By.css('form .govuk-button--secondary'),
    );
    clearButton.nativeElement.click();
    await flushSignalEffects(fixture);

    expect(component.form.getRawValue()).toMatchObject({ code: '', name: '' });
    expect(component.vm()).toEqual(
      expect.objectContaining({
        hasSearched: false,
        currentPage: 0,
        totalPages: 0,
        rows: [],
        isLoading: false,
        searchErrors: [],
      }),
    );
    expect(fixture.debugElement.query(By.css('app-sortable-table'))).toBeNull();
    expect(fixture.debugElement.query(By.css('app-pagination'))).toBeNull();
    expect(fixture.debugElement.query(By.css('app-error-summary'))).toBeNull();
  });

  it('ignores an in-flight search response after Clear search is clicked', async () => {
    const inFlightResponse = new Subject<StandardApplicantPage>();
    getStandardApplicantsMock.mockReturnValueOnce(inFlightResponse);

    component.form.patchValue({ code: 'SA01' });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(component.vm().isLoading).toBe(true);

    const clearButton = fixture.debugElement.query(
      By.css('form .govuk-button--secondary'),
    );
    clearButton.nativeElement.click();
    await flushSignalEffects(fixture);

    inFlightResponse.next({
      pageNumber: 0,
      pageSize: 10,
      totalElements: 1,
      content: [
        {
          code: 'SA01',
          applicant: {
            organisation: {
              name: 'Applicant Org',
              contactDetails: { addressLine1: '1 Test Street' },
            },
          },
          startDate: '2026-01-01',
          endDate: '2026-12-31',
        },
      ],
      elementsOnPage: 1,
      totalPages: 1,
    });
    inFlightResponse.complete();
    await flushSignalEffects(fixture);

    expect(component.vm()).toEqual(
      expect.objectContaining({
        hasSearched: false,
        rows: [],
        totalPages: 0,
        isLoading: false,
        searchErrors: [],
      }),
    );
    expect(fixture.debugElement.query(By.css('app-sortable-table'))).toBeNull();
  });

  it('ignores an in-flight search error after Clear search is clicked', async () => {
    const inFlightResponse = new Subject<StandardApplicantPage>();
    getStandardApplicantsMock.mockReturnValueOnce(inFlightResponse);

    component.form.patchValue({ code: 'SA01' });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    const clearButton = fixture.debugElement.query(
      By.css('form .govuk-button--secondary'),
    );
    clearButton.nativeElement.click();
    await flushSignalEffects(fixture);

    inFlightResponse.error(new Error('Late failure'));
    await flushSignalEffects(fixture);

    expect(component.vm()).toEqual(
      expect.objectContaining({
        hasSearched: false,
        rows: [],
        totalPages: 0,
        isLoading: false,
        searchErrors: [],
      }),
    );
    expect(fixture.debugElement.query(By.css('app-error-summary'))).toBeNull();
  });

  it('loads selected page when pagination changes', async () => {
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);
    getStandardApplicantsMock.mockClear();

    component.onPageChange(3);
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock).toHaveBeenCalledWith(
      {
        code: undefined,
        name: undefined,
        from: component.form.controls.date.value,
        to: component.form.controls.date.value,
        pageNumber: 3,
        pageSize: 10,
        sort: ['code,asc'],
      },
      'body',
      false,
      {
        transferCache: true,
      },
    );
  });

  it('ignores page changes while a page load is already in flight', async () => {
    const inFlightResponse = new Subject<StandardApplicantPage>();

    getStandardApplicantsMock.mockReturnValueOnce(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 1,
        content: [
          {
            code: 'SA01',
            applicant: {
              organisation: {
                name: 'Applicant Org',
                contactDetails: { addressLine1: '1 Test Street' },
              },
            },
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
        elementsOnPage: 1,
        totalPages: 4,
      }),
    );

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    getStandardApplicantsMock.mockReturnValueOnce(inFlightResponse);

    component.onPageChange(1);
    await flushSignalEffects(fixture);

    expect(component.vm().currentPage).toBe(1);
    expect(searchState.state().currentPage).toBe(1);
    expect(component.vm().isLoading).toBe(true);

    getStandardApplicantsMock.mockClear();

    component.onPageChange(2);
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock).not.toHaveBeenCalled();
    expect(component.vm().currentPage).toBe(1);
    expect(searchState.state().currentPage).toBe(1);

    inFlightResponse.next({
      pageNumber: 1,
      pageSize: 10,
      totalElements: 1,
      content: [
        {
          code: 'SA01',
          applicant: {
            organisation: {
              name: 'Applicant Org',
              contactDetails: { addressLine1: '1 Test Street' },
            },
          },
          startDate: '2026-01-01',
          endDate: '2026-12-31',
        },
      ],
      elementsOnPage: 1,
      totalPages: 4,
    });
    inFlightResponse.complete();
    await flushSignalEffects(fixture);
  });

  it('maps useFrom sort key to backend from parameter on the current page', async () => {
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);
    getStandardApplicantsMock.mockClear();

    component.onSortChange({ key: 'useFrom', direction: 'desc' });
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock).toHaveBeenCalledWith(
      {
        code: undefined,
        name: undefined,
        from: component.form.controls.date.value,
        to: component.form.controls.date.value,
        pageNumber: 0,
        pageSize: 10,
        sort: ['from,desc'],
      },
      'body',
      false,
      {
        transferCache: true,
      },
    );
  });

  it('resets to the first page when sorting after paging', async () => {
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    getStandardApplicantsMock.mockReturnValueOnce(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 11,
        content: [
          {
            code: 'SA10',
            applicant: {
              organisation: {
                name: 'Applicant Org',
                contactDetails: { addressLine1: '10 Test Street' },
              },
            },
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
        elementsOnPage: 1,
        totalPages: 2,
      }),
    );

    getStandardApplicantsMock.mockClear();
    component.onPageChange(1);
    await flushSignalEffects(fixture);

    getStandardApplicantsMock.mockReturnValueOnce(
      of({
        pageNumber: 1,
        pageSize: 10,
        totalElements: 11,
        content: [
          {
            code: 'SA01',
            applicant: {
              organisation: {
                name: 'Applicant Org',
                contactDetails: { addressLine1: '1 Test Street' },
              },
            },
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
        elementsOnPage: 1,
        totalPages: 2,
      }),
    );

    component.onSortChange({ key: 'useFrom', direction: 'desc' });
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock).toHaveBeenLastCalledWith(
      {
        code: undefined,
        name: undefined,
        from: component.form.controls.date.value,
        to: component.form.controls.date.value,
        pageNumber: 0,
        pageSize: 10,
        sort: ['from,desc'],
      },
      'body',
      false,
      {
        transferCache: true,
      },
    );
    expect(component.vm().currentPage).toBe(0);
  });

  it('sorts using the last applied filters when the current form is invalid', async () => {
    component.form.controls.date.setValue('2025-03-12');
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    component.form.patchValue({
      name: 'x'.repeat(101),
      date: '2024-01-01',
    });
    getStandardApplicantsMock.mockClear();

    component.onSortChange({ key: 'useFrom', direction: 'desc' });
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock).toHaveBeenCalledWith(
      {
        code: undefined,
        name: undefined,
        from: '2025-03-12',
        to: '2025-03-12',
        pageNumber: 0,
        pageSize: 10,
        sort: ['from,desc'],
      },
      'body',
      false,
      {
        transferCache: true,
      },
    );
    expect(component.vm().sortField).toEqual({
      key: 'useFrom',
      direction: 'desc',
    });
  });

  it('paginates using the last applied filters when the current form is invalid', async () => {
    component.form.controls.date.setValue('2025-03-12');
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    component.form.patchValue({
      code: '12345678901',
      date: '2024-01-01',
    });
    getStandardApplicantsMock.mockClear();

    component.onPageChange(3);
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock).toHaveBeenCalledWith(
      {
        code: undefined,
        name: undefined,
        from: '2025-03-12',
        to: '2025-03-12',
        pageNumber: 3,
        pageSize: 10,
        sort: ['code,asc'],
      },
      'body',
      false,
      {
        transferCache: true,
      },
    );
    expect(component.vm().currentPage).toBe(3);
  });

  it('updates rows and total pages on successful response', async () => {
    getStandardApplicantsMock.mockReturnValueOnce(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 1,
        content: [
          {
            code: 'SA01',
            applicant: {
              organisation: {
                name: 'Applicant Org',
                contactDetails: { addressLine1: '1 Test Street' },
              },
            },
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
        elementsOnPage: 1,
        totalPages: 7,
      }),
    );

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(component.vm().rows).toEqual([
      {
        code: 'SA01',
        name: 'Applicant Org',
        useFrom: '1 Jan 2026',
        useTo: '31 Dec 2026',
      },
    ]);
    expect(component.vm().totalPages).toBe(7);
    expect(component.vm().searchErrors).toEqual([]);
  });

  it('captures API errors into searchErrors state', async () => {
    getStandardApplicantsMock.mockReturnValueOnce(
      throwError(() => new Error('Request failed')),
    );

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(component.vm().rows).toEqual([]);
    expect(component.vm().totalPages).toBe(0);
    expect(component.vm().searchErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'search',
          text: 'Request failed',
        }),
      ]),
    );
    expect(
      fixture.debugElement.query(By.css('app-error-summary')),
    ).toBeTruthy();
  });

  it('shows an error state instead of the table no-data state when the search fails', async () => {
    getStandardApplicantsMock.mockReturnValueOnce(
      throwError(() => new Error('Request failed')),
    );

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(
      fixture.debugElement.query(By.css('app-error-summary')),
    ).toBeTruthy();
    expect(fixture.debugElement.query(By.css('app-sortable-table'))).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.app-sortable-table__empty'),
    ).toBeNull();
    expect(
      fixture.debugElement.query(By.css('app-notification-banner')),
    ).toBeNull();
  });

  describe('getParamsForRequest', () => {
    const getParamsForRequest = () =>
      (
        component as unknown as {
          getParamsForRequest: () =>
            | { code?: string; name?: string }
            | undefined;
        }
      ).getParamsForRequest();

    const setAppliedFilters = (filters: { code?: string; name?: string }) => {
      (
        component as unknown as {
          appliedFilters: { code?: string; name?: string };
        }
      ).appliedFilters = filters;
    };

    it.each([
      [{ code: ' SA01 ' }, { code: 'SA01' }],
      [{ name: ' Applicant Org ' }, { name: 'Applicant Org' }],
      [
        { code: ' SA01 ', name: ' Applicant Org ' },
        { code: 'SA01', name: 'Applicant Org' },
      ],
      [{}, {}],
      [{ code: '   ', name: '   ' }, {}],
    ])(
      'returns trimmed applied filters and sort without pagination',
      (filters, expected) => {
        setAppliedFilters(filters);

        expect(getParamsForRequest()).toEqual({
          ...expected,
          sort: ['code,asc'],
        });
        expect(component.vm().searchErrors).toEqual([]);
      },
    );
  });

  it('exports CSV using the last applied filters and downloads a dated file', async () => {
    component.form.patchValue({
      code: ' SA01 ',
    });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    const createObjectUrlSpy = jest.fn(() => 'blob:standard-applicants');
    const revokeObjectUrlSpy = jest.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectUrlSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlSpy,
    });

    const link = document.createElement('a');
    const clickSpy = jest.spyOn(link, 'click').mockImplementation(() => {});
    const removeSpy = jest.spyOn(link, 'remove').mockImplementation(() => {});
    const originalCreateElement = document.createElement.bind(document);
    const createElementSpy = jest
      .spyOn(document, 'createElement')
      .mockImplementation((tagName: string): HTMLElement => {
        if (tagName === 'a') {
          return link;
        }

        return originalCreateElement(tagName);
      });
    const appendChildSpy = jest.spyOn(document.body, 'appendChild');

    component.onExportButtonClick();
    await flushSignalEffects(fixture);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(standardApplicantsExportMock).toHaveBeenCalledWith(
      { code: 'SA01', sort: ['code,asc'] },
      'response',
      false,
      {
        httpHeaderAccept: 'text/csv',
        transferCache: false,
      },
    );
    expect(createObjectUrlSpy).toHaveBeenCalledWith(expect.any(Blob));
    expect(createElementSpy).toHaveBeenCalledWith('a');
    expect(link.href).toBe('blob:standard-applicants');
    expect(link.download).toMatch(
      /^standard-applicant-export-csv-\d{4}-\d{2}-\d{2}\.csv$/,
    );
    expect(appendChildSpy).toHaveBeenCalledWith(link);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:standard-applicants');
    expect(component.vm().exportSuccess).toBe(true);
    expect(
      fixture.nativeElement.querySelector('app-success-banner')?.textContent,
    ).toContain('Successfully exported CSV');
  });

  it.each([
    {},
    { code: 'SA01' },
    { name: 'Applicant Org' },
    { code: 'SA01', name: 'Applicant Org' },
  ])(
    'exports and prints all matches using applied filters %o and selected sort',
    async (filters) => {
      component.form.patchValue({ ...filters, date: '2025-03-12' });
      component.onSubmit(new SubmitEvent('submit'));
      await flushSignalEffects(fixture);
      component.onSortChange({ key: 'name', direction: 'desc' });
      await flushSignalEffects(fixture);
      component.onPageChange(1);
      await flushSignalEffects(fixture);
      component.form.patchValue({
        code: 'unsubmitted-invalid-code',
        name: 'Not searched',
        date: '2024-01-01',
      });

      component.onExportButtonClick();
      await flushSignalEffects(fixture);
      component.onPrintButtonClick();
      await flushSignalEffects(fixture);

      expect(getStandardApplicantsMock.mock.lastCall?.[0]).toMatchObject({
        from: '2025-03-12',
        to: '2025-03-12',
        pageNumber: 1,
        sort: ['name,desc'],
      });
      const expected = { ...filters, sort: ['name,desc'] };
      expect(standardApplicantsExportMock).toHaveBeenCalledWith(
        expected,
        'response',
        false,
        {
          httpHeaderAccept: 'text/csv',
          transferCache: false,
        },
      );
      expect(printStandardApplicantsMock).toHaveBeenCalledWith({
        ...expected,
        from: '2025-03-12',
        to: '2025-03-12',
      });
      expect(component.vm().searchErrors).toEqual([]);
    },
  );

  it('prints standard applicants using the last applied filter', async () => {
    component.form.patchValue({ name: ' Applicant Org ' });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    component.onPrintButtonClick();
    await flushSignalEffects(fixture);

    expect(printStandardApplicantsMock).toHaveBeenCalledWith({
      name: 'Applicant Org',
      from: component.form.controls.date.value,
      to: component.form.controls.date.value,
      sort: ['code,asc'],
    });
    expect(generateStandardApplicantsPdfMock).toHaveBeenCalledWith(
      expect.objectContaining({ reportTitle: 'Standard Applicants' }),
    );
    expect(component.actionType()).toBe('PDF');
    expect(component.vm()).toEqual(
      expect.objectContaining({
        isActionLoading: false,
        printSuccess: true,
        searchErrors: [],
      }),
    );
  });

  it('uses the newly submitted date for both search and print bounds', async () => {
    component.form.controls.date.setValue('2025-03-12');
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    const newDate = '2025-03-13';
    component.form.controls.date.setValue(newDate);
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(getStandardApplicantsMock.mock.lastCall?.[0]).toMatchObject({
      from: newDate,
      to: newDate,
    });

    component.onPrintButtonClick();
    await flushSignalEffects(fixture);

    expect(printStandardApplicantsMock).toHaveBeenCalledWith(
      expect.objectContaining({ from: newDate, to: newDate }),
    );
  });

  it('shows a print error when the print response has no applicants', async () => {
    component.form.patchValue({ code: 'SA01' });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    printStandardApplicantsMock.mockReturnValueOnce(
      of({
        reportTitle: 'Standard Applicants',
        searchCriteria: {
          code: 'SA01',
          name: null,
          addressLine1: null,
          from: null,
          to: null,
        },
        generatedAt: '2026-01-01T00:00:00Z',
        recordCount: 0,
        applicants: [],
      }),
    );

    component.onPrintButtonClick();
    await flushSignalEffects(fixture);

    expect(generateStandardApplicantsPdfMock).not.toHaveBeenCalled();
    expect(component.vm()).toEqual(
      expect.objectContaining({
        isActionLoading: false,
        searchErrors: [
          {
            id: 'search',
            text:
              APPLICATIONS_LIST_ERROR_MESSAGES.pdfGenerateGeneric +
              ' Please try again later',
          },
        ],
      }),
    );
  });

  it('captures print API errors in searchErrors', async () => {
    component.form.patchValue({ code: 'SA01' });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    printStandardApplicantsMock.mockReturnValueOnce(
      throwError(() => new Error('Print request failed')),
    );

    component.onPrintButtonClick();
    await flushSignalEffects(fixture);

    expect(generateStandardApplicantsPdfMock).not.toHaveBeenCalled();
    expect(component.vm()).toEqual(
      expect.objectContaining({
        isActionLoading: false,
        searchErrors: [{ id: 'search', text: 'Request failed' }],
      }),
    );
  });

  it('shows an error when the export response body is missing', async () => {
    component.form.patchValue({
      name: ' Applicant Org ',
    });
    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    standardApplicantsExportMock.mockReturnValueOnce(
      of(
        new HttpResponse({
          body: '',
          headers: new HttpHeaders({
            'content-type': 'text/csv;charset=utf-8',
          }),
          status: 200,
        }),
      ),
    );
    const createObjectUrlSpy = jest.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectUrlSpy,
    });

    component.onExportButtonClick();
    await flushSignalEffects(fixture);

    expect(createObjectUrlSpy).not.toHaveBeenCalled();
    expect(component.vm().exportSuccess).toBe(false);
    expect(component.vm().searchErrors).toEqual([
      { text: 'Failed to export CSV. Please try again later' },
    ]);
  });

  it('rejects missing or invalid applicant IDs', () => {
    const row = {
      code: 'SA01',
      name: 'Test applicant',
      useFrom: '',
      useTo: '',
    };
    expect(component.validApplicantId(row)).toBeNull();
    expect(
      component.validApplicantId({ ...row, standardApplicantId: -1 }),
    ).toBeNull();
  });

  it('persists the current search snapshot before navigating to the view', async () => {
    getStandardApplicantsMock.mockReturnValueOnce(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 1,
        content: [
          {
            standardApplicantId: 17,
            code: 'SA01',
            applicant: {
              organisation: {
                name: 'Applicant Org',
                contactDetails: { addressLine1: '1 Test Street' },
              },
            },
            startDate: '2026-01-01',
            endDate: '2026-12-31',
          },
        ],
        elementsOnPage: 1,
        totalPages: 1,
      }),
    );

    component.form.patchValue({
      code: ' SA01 ',
      name: ' Applicant Org ',
      date: '2025-03-12',
    });

    component.onSubmit(new SubmitEvent('submit'));
    await flushSignalEffects(fixture);

    expect(component.vm().rows).toEqual([
      expect.objectContaining({ standardApplicantId: 17 }),
    ]);
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector(
      'app-sortable-table a.govuk-button',
    );
    expect(link?.getAttribute('href')).toBe(
      '/reference-data/standard-applicants/17',
    );
    expect(link?.textContent).toContain('Applicant Org');
    component.onViewClick();

    expect(searchForm.state()).toEqual({
      code: ' SA01 ',
      name: ' Applicant Org ',
      date: '2025-03-12',
    });
    expect(searchState.state()).toEqual({
      hasSearched: true,
      currentPage: 0,
      pageSize: 10,
      sortField: { key: 'code', direction: 'asc' },
      appliedFilters: {
        from: '2025-03-12',
        to: '2025-03-12',
        code: 'SA01',
        name: 'Applicant Org',
      },
    });
  });
});
