import {
  HttpErrorResponse,
  HttpHeaders,
  HttpResponse,
} from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';

import { ConfirmationDialogComponent } from '@components/confirmation-dialog/confirmation-dialog.component';
import { DateInputComponent } from '@components/date-input/date-input.component';
import { DurationSectionComponent } from '@components/duration-section/duration-section.component';
import { Reports } from '@components/reports/reports.component';
import { SearchWarrantsSectionComponent } from '@components/search-warrants-section/search-warrants-section.component';
import { WorkloadSectionComponent } from '@components/workload-section/workload-section.component';
import {
  CourtLocationGetSummaryDto,
  CriminalJusticeAreaGetDto,
  JobAcknowledgement,
  JobType,
  RecentReport,
  ReportsApi,
} from '@openapi';
import {
  JobPollingFacade,
  PolledJobStatus,
} from '@services/jobs/job-polling.facade';
import { ReferenceDataFacade } from '@services/reference-data.facade';

const referenceDataLoadError = signal(false);
const standardApplicantLoadError = signal(false);
const refFacadeStub: Pick<
  ReferenceDataFacade,
  | 'courtLocations$'
  | 'cja$'
  | 'hasPlaceLoadError'
  | 'hasStandardApplicantLoadError'
  | 'refresh'
  | 'standardApplicants'
> = {
  courtLocations$: of<CourtLocationGetSummaryDto[]>([
    { courtId: 1, name: 'Alpha Court', locationCode: 'A1' },
  ]),
  cja$: of<CriminalJusticeAreaGetDto[]>([
    { code: 'C1', description: 'Area One' },
  ]),
  hasPlaceLoadError: referenceDataLoadError,
  hasStandardApplicantLoadError: standardApplicantLoadError,
  refresh: jest.fn(),
  standardApplicants: signal([]),
};

const reportsApiMock = {
  getRecentReports: jest.fn(),
  createDurationReport: jest.fn(),
  createCombinedApplicationListReport: jest.fn(),
  createFeesReport: jest.fn(),
  createListMaintenanceReport: jest.fn(),
  createPrivateProsecutorsIndexReport: jest.fn(),
  createSearchWarrantsReport: jest.fn(),
  createWorkloadReport: jest.fn(),
  createActivityAuditReport: jest.fn(),
  downloadReport: jest.fn(),
};

const jobPollingFacadeMock = {
  watchJob: jest.fn(),
};

const jobAcknowledgement = {
  id: 'job-1',
  status: 'RECEIVED',
} as unknown as JobAcknowledgement;

const completedJob: PolledJobStatus = {
  id: 'job-1',
  rawStatus: 'COMPLETED',
  state: 'succeeded',
  isTerminal: true,
  createdCount: null,
  errorCount: null,
  totalCount: null,
  message: null,
  raw: {},
};

type ReportsHarness = {
  createPpiReport: () => void;
  startCreatePpiReport: (request: unknown) => void;
  stopReportCreate: () => void;
  stopReportPolling: () => void;
  showReportProgress: () => void;
  createPpiRequest: () => unknown;
};

describe('ReportsComponent', () => {
  let component: Reports;
  let fixture: ComponentFixture<Reports>;
  let anchorClickSpy: jest.SpyInstance;
  let createObjectUrlSpy: jest.Mock;

  beforeEach(async () => {
    jobPollingFacadeMock.watchJob.mockReset();
    reportsApiMock.getRecentReports.mockReturnValue(of([]));
    referenceDataLoadError.set(false);
    standardApplicantLoadError.set(false);
    jest.mocked(refFacadeStub.refresh).mockClear();
    createObjectUrlSpy = jest.fn(() => 'blob:report-csv');
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrlSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: jest.fn(),
    });
    anchorClickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation();

    await TestBed.configureTestingModule({
      imports: [Reports],
      providers: [
        provideRouter([]),
        { provide: ReferenceDataFacade, useValue: refFacadeStub },
        { provide: ReportsApi, useValue: reportsApiMock },
        { provide: JobPollingFacade, useValue: jobPollingFacadeMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Reports);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('selects a report without presenting an incomplete submission form', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('form')).toBeNull();
    const duration =
      element.querySelector<HTMLInputElement>('#report-duration');
    expect(duration).not.toBeNull();
    duration?.click();
    fixture.detectChanges();
    expect(component.form.controls.report.value).toBe('duration');
    expect(element.querySelector('#list-date-from-day')).not.toBeNull();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it.each([
    'fees',
    'listMaintenance',
    'searchWarrants',
    'workload',
    'duration',
    'combinedApplicationList',
    'privateProsecutorsIndex',
  ] as const)(
    'preserves date and location defaults and validation for %s',
    (name) => {
      const group = component.form.controls[name];
      expect(group.getRawValue()).toEqual(
        expect.objectContaining({
          dateFrom: null,
          dateTo: null,
          court: '',
          otherLocation: '',
          cja: '',
        }),
      );
      group.enable({ emitEvent: false });
      expect(group.controls.dateFrom.hasError('required')).toBe(true);
      expect(group.controls.dateTo.hasError('required')).toBe(true);

      group.controls.dateFrom.setValue('2026-06-02');
      group.controls.dateTo.setValue('2026-06-01');
      expect(group.hasError('dateRange')).toBe(true);
      group.controls.dateTo.setValue('2026-06-02');
      expect(group.hasError('dateRange')).toBe(false);
      expect(group.controls.dateFrom.hasError('required')).toBe(false);
      expect(group.controls.dateTo.hasError('required')).toBe(false);
    },
  );

  it('creates independent date and location controls for each report', () => {
    const groups = [
      component.form.controls.fees,
      component.form.controls.listMaintenance,
      component.form.controls.searchWarrants,
      component.form.controls.workload,
      component.form.controls.duration,
      component.form.controls.combinedApplicationList,
      component.form.controls.privateProsecutorsIndex,
    ];
    for (const field of [
      'dateFrom',
      'dateTo',
      'court',
      'otherLocation',
      'cja',
    ] as const) {
      const controls = groups.map((group) => group.controls[field]);
      expect(new Set(controls).size).toBe(groups.length);
    }
  });

  it('preserves the report option order, identifiers, labels and hints', () => {
    expect(
      component.reportOptions.map(({ id, label, hint }) => [id, label, hint]),
    ).toEqual([
      [
        'combined-application-list',
        'Combined application list',
        'Open and closed lists with application and fee details.',
      ],
      [
        'activity-audit',
        'Activity audit',
        'Provides a report of all user activity for a given period and optionally filtered by username.',
      ],
      [
        'fees',
        'Fees',
        'Report of dealt-with applications with fee details for a date range and optional filters.',
      ],
      [
        'list-maintenance',
        'List maintenance',
        "Provides a report of all 'open' lists that are older than a specified date.",
      ],
      [
        'search-warrants',
        'Search warrants',
        'Provides an index of all search warrants by date and location filters.',
      ],
      [
        'workload',
        'Workload',
        'Closed lists by date and location within a specified period.',
      ],
      [
        'duration',
        'Duration',
        'Closed lists with recorded duration for a date range and location filters.',
      ],
      [
        'private-prosecutors-index',
        'Private prosecutors index',
        'Index of applications for MX99010 (private prosecutors).',
      ],
    ]);
  });

  it('shows a reference data error before a report is selected and refreshes after rendering', async () => {
    fixture.destroy();
    referenceDataLoadError.set(true);
    fixture = TestBed.createComponent(Reports);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();

    expect(refFacadeStub.refresh).toHaveBeenCalledTimes(1);

    expect(fixture.nativeElement.textContent).toContain('There is a problem');
    expect(fixture.nativeElement.textContent).toContain(
      'Failed to load reference data',
    );
  });

  it('shows and retries an applicant-only reference-data failure after rendering', async () => {
    fixture.destroy();
    standardApplicantLoadError.set(true);
    fixture = TestBed.createComponent(Reports);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(refFacadeStub.refresh).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain(
      'Failed to load standard applicant suggestions',
    );

    standardApplicantLoadError.set(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(
      'Failed to load standard applicant suggestions',
    );
  });

  it.each(['fees', 'private-prosecutors-index'] as const)(
    'retries an applicant reference-data failure when submitting the %s report',
    (reportId) => {
      component.form.controls.report.setValue(reportId);
      standardApplicantLoadError.set(true);

      component.onDownload();

      expect(refFacadeStub.refresh).toHaveBeenCalledTimes(1);
    },
  );

  it('allows leaving without a warning when no report is active', () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
    expect(component.canLeave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it.each([false, true])(
    'respects the navigation confirmation: %s',
    (leave) => {
      (component as unknown as ReportsHarness).showReportProgress();
      fixture.detectChanges();
      const dialog = fixture.debugElement.query(
        By.directive(ConfirmationDialogComponent),
      ).componentInstance as ConfirmationDialogComponent;
      const confirm = jest.spyOn(dialog, 'confirm').mockReturnValue(of(leave));
      const decision = jest.fn();
      (component.canLeave() as Observable<boolean>).subscribe(decision);
      expect(decision).toHaveBeenCalledWith(leave);
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(component.isReportInProgress()).toBe(true);
    },
  );

  it('warns before leaving while a report job ID remains pending', () => {
    component.pendingReportJobId.set('job-1');
    fixture.detectChanges();
    const dialog = fixture.debugElement.query(
      By.directive(ConfirmationDialogComponent),
    ).componentInstance as ConfirmationDialogComponent;
    const confirm = jest.spyOn(dialog, 'confirm').mockReturnValue(of(false));
    const decision = jest.fn();

    (component.canLeave() as Observable<boolean>).subscribe(decision);

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(decision).toHaveBeenCalledWith(false);
    expect(
      window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
    ).toBe(false);
  });

  it('warns on unload only during progress and removes the listener on destruction', () => {
    const unload = (): boolean =>
      window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(unload()).toBe(true);
    (component as unknown as ReportsHarness).showReportProgress();
    fixture.detectChanges();
    expect(unload()).toBe(false);
    fixture.destroy();
    expect(unload()).toBe(true);
  });

  it.each(['success', 'error'] as const)(
    'removes navigation warnings after report %s',
    (kind) => {
      (component as unknown as ReportsHarness).showReportProgress();
      fixture.detectChanges();
      const dialog = fixture.debugElement.query(
        By.directive(ConfirmationDialogComponent),
      ).componentInstance as ConfirmationDialogComponent;
      const dismiss = jest.spyOn(dialog, 'dismiss');
      const internals = component as unknown as {
        showReportSuccess: () => void;
        showReportError: (message: string) => void;
      };
      if (kind === 'success') {
        internals.showReportSuccess();
      } else {
        internals.showReportError('Failed');
      }
      fixture.detectChanges();
      expect(component.canLeave()).toBe(true);
      expect(dismiss).toHaveBeenCalledTimes(1);
      expect(
        window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
      ).toBe(true);
    },
  );

  const recentReport: RecentReport = {
    id: 'recent-job',
    type: JobType.FEES_REPORT,
    completedAt: '2026-10-07T12:30:00Z',
  };

  it('opens Preview for the selected report without downloading', () => {
    const secondReport: RecentReport = {
      ...recentReport,
      id: 'second-job',
    };
    component.recentReports.set([recentReport, secondReport]);
    fixture.detectChanges();

    const links = (
      fixture.nativeElement as HTMLElement
    ).querySelectorAll<HTMLAnchorElement>('a[target="appreg-report-preview"]');
    expect(links).toHaveLength(2);

    const previewUrl = links[1].getAttribute('href') ?? '';
    const parsedUrl = new URL(previewUrl, 'http://localhost');

    expect(parsedUrl.pathname).toBe('/reports/second-job/preview');
    expect(parsedUrl.searchParams.get('type')).toBe(JobType.FEES_REPORT);
    expect(parsedUrl.searchParams.get('completedAt')).toBe(
      secondReport.completedAt,
    );

    const focus = jest.fn();
    const open = jest
      .spyOn(window, 'open')
      .mockReturnValue({ focus } as unknown as Window);

    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    links[1].dispatchEvent(click);

    expect(click.defaultPrevented).toBe(true);
    expect(open).toHaveBeenCalledWith(
      previewUrl,
      'appreg-report-preview',
      expect.stringContaining('popup'),
    );
    expect(focus).toHaveBeenCalledTimes(1);
    expect(reportsApiMock.downloadReport).not.toHaveBeenCalled();
  });

  it('leaves a modified Preview click to the browser', () => {
    const open = jest.spyOn(window, 'open');
    const click = new MouseEvent('click', {
      cancelable: true,
      button: 0,
      ctrlKey: true,
    });
    component.onPreviewRecent(recentReport, click);

    expect(click.defaultPrevented).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });

  it('shows feedback when the Preview popup is blocked', () => {
    jest.spyOn(window, 'open').mockReturnValue(null);

    component.onPreviewRecent(recentReport);

    expect(component.recentDownloadFeedback()).toBe(
      'Allow popups for this site to preview reports.',
    );
    expect(reportsApiMock.downloadReport).not.toHaveBeenCalled();
  });

  it('loads recent reports on entry and again after navigating back', () => {
    expect(reportsApiMock.getRecentReports).toHaveBeenCalledWith(
      undefined,
      false,
      expect.objectContaining({ transferCache: false }),
    );
    fixture.destroy();
    reportsApiMock.getRecentReports.mockReturnValue(of([recentReport]));
    fixture = TestBed.createComponent(Reports);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.recentReports()).toEqual([recentReport]);
    expect(fixture.nativeElement.textContent).toContain('7 Oct 2026 at 13:30');
    expect(fixture.nativeElement.textContent).toContain('Download');
  });

  it.each([
    ['2026-01-07T12:30:00Z', '7 Jan 2026 at 12:30'],
    ['2026-07-07T12:30:00Z', '7 Jul 2026 at 13:30'],
  ])('displays %s in UK time', (completedAt, expected) => {
    component.recentReports.set([{ ...recentReport, completedAt }]);
    fixture.detectChanges();
    const section = fixture.nativeElement.querySelector(
      'section[aria-labelledby="recent-reports-heading"]',
    ) as HTMLElement;
    expect(section.textContent).toContain(expected);
    expect(section.textContent).toContain('Completed');
    expect(
      section.querySelector('button .govuk-visually-hidden')?.textContent,
    ).toContain(expected);
  });

  it('shows loading, an error and a working retry for recent reports', () => {
    const response = new Subject<RecentReport[]>();
    reportsApiMock.getRecentReports.mockReturnValue(response);
    component.loadRecentReports();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Loading recent reports',
    );
    response.error(new Error('network'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Recent reports could not be loaded',
    );
    reportsApiMock.getRecentReports.mockReturnValue(of([]));
    (
      fixture.nativeElement.querySelector(
        'section[aria-labelledby="recent-reports-heading"] button',
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'You have no recent reports available for download.',
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'You can download your recently generated reports again.',
    );
  });

  it('downloads the saved job repeatedly without generation or changing the current form', () => {
    component.form.controls.report.setValue('duration');
    reportsApiMock.downloadReport.mockReturnValue(
      of(new HttpResponse({ body: new Blob(['CSV']) })),
    );
    component.recentReports.set([recentReport]);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector(
      'section[aria-labelledby="recent-reports-heading"] .moj-button-menu__item[type="button"]',
    ) as HTMLButtonElement;
    button.click();
    button.click();
    expect(reportsApiMock.downloadReport).toHaveBeenCalledTimes(2);
    expect(reportsApiMock.downloadReport).toHaveBeenCalledWith(
      { jobId: 'recent-job' },
      'response',
      false,
      expect.objectContaining({ transferCache: false }),
    );
    expect(component.form.controls.report.value).toBe('duration');
    expect(component.recentDownloadFeedback()).toContain(
      'fees report has downloaded',
    );
    expect(reportsApiMock.createDurationReport).not.toHaveBeenCalled();
    expect(jobPollingFacadeMock.watchJob).not.toHaveBeenCalled();
  });

  it('prevents duplicate concurrent downloads and handles an empty response', () => {
    const response = new Subject<HttpResponse<Blob>>();
    reportsApiMock.downloadReport.mockReturnValue(response);
    component.onDownloadRecent(recentReport);
    component.onDownloadRecent(recentReport);
    expect(reportsApiMock.downloadReport).toHaveBeenCalledTimes(1);
    expect(component.recentDownloadId()).toBe('recent-job');
    response.next(new HttpResponse<Blob>());
    expect(component.recentDownloadId()).toBeNull();
    expect(component.recentDownloadFeedback()).toContain('No CSV was returned');
  });

  it.each([
    [400, 'no longer available'],
    [404, 'no longer available'],
    [409, 'no longer available'],
    [410, 'no longer available'],
    [401, 'sign in'],
    [403, 'permission'],
    [500, 'Try again'],
  ])(
    'handles recent download HTTP %s without dropping the saved report',
    (status, text) => {
      component.recentReports.set([recentReport]);
      reportsApiMock.downloadReport.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: Number(status) })),
      );
      component.onDownloadRecent(recentReport);
      expect(component.recentDownloadFeedback()).toContain(text);
      expect(component.recentDownloadId()).toBeNull();
      expect(component.recentReports()).toEqual([recentReport]);
    },
  );

  it('refreshes recent reports on completion even if automatic downloading fails', () => {
    reportsApiMock.getRecentReports.mockReturnValue(of([recentReport]));
    reportsApiMock.downloadReport.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    (
      component as unknown as {
        handleReportJobStatus: (job: PolledJobStatus) => void;
      }
    ).handleReportJobStatus(completedJob);
    expect(reportsApiMock.getRecentReports).toHaveBeenCalledTimes(2);
    expect(component.recentReports()).toEqual([recentReport]);
    expect(component.vm().reportFeedback?.kind).toBe('error');
  });

  it.each([
    [JobType.ACTIVITY_AUDIT_REPORT, 'Activity audit'],
    [JobType.FEES_REPORT, 'Fees'],
    [JobType.LIST_MAINTENANCE_REPORT, 'List maintenance'],
    [JobType.SEARCH_WARRANTS_REPORT, 'Search warrants'],
    [JobType.WORKLOAD_REPORT, 'Workload'],
    [JobType.DURATION_REPORT, 'Duration'],
    [JobType.COMBINED_APPLICATION_LIST_REPORT, 'Combined application list'],
    [JobType.PRIVATE_PROSECUTORS_INDEX_REPORT, 'Private prosecutors index'],
  ])(
    'identifies %s independently of the selected form',
    (type, expectedLabel) => {
      expect(component.recentReportLabel({ ...recentReport, type })).toBe(
        expectedLabel,
      );
    },
  );

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the clear filters button for every report type', () => {
    const reportIds = [
      'activity-audit',
      'fees',
      'list-maintenance',
      'search-warrants',
      'workload',
      'duration',
      'private-prosecutors-index',
    ];

    for (const reportId of reportIds) {
      component.form.controls.report.setValue(reportId);
      fixture.detectChanges();

      const clearButton = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('button'),
      ).find((button) => button.textContent?.trim() === 'Clear filters');

      expect(clearButton).toBeTruthy();
    }
  });

  it('filters search warrant court suggestions via the facade', () => {
    component.form.controls.report.setValue('search-warrants');
    fixture.detectChanges();

    component.suggestionsFacade.setCourthouseSearch('alpha');
    component.suggestionsFacade.onCourthouseInputChange();

    expect(component.suggestionsFacade.filteredCourthouses()).toEqual([
      expect.objectContaining({
        label: 'A1 - Alpha Court',
        locationCode: 'A1',
        value: 'A1',
      }),
    ]);
  });

  it('passes the search warrants group and suggestions facade to the section', () => {
    component.form.controls.report.setValue('search-warrants');
    fixture.detectChanges();

    const section = fixture.debugElement.query(
      By.directive(SearchWarrantsSectionComponent),
    ).componentInstance as SearchWarrantsSectionComponent;

    expect(section.group()).toBe(component.searchWarrantsGroup);
    expect(section.suggestions()).toBe(component.suggestionsFacade);
    expect(section.errorMap()).toBe(component.errorMap);
    expect(section.externalErrors()).toBe(component.vm().errorSummary);
  });

  it('passes the workload group and suggestions facade to the section', () => {
    component.form.controls.report.setValue('workload');
    fixture.detectChanges();

    const section = fixture.debugElement.query(
      By.directive(WorkloadSectionComponent),
    ).componentInstance as WorkloadSectionComponent;

    expect(section.group()).toBe(component.workloadGroup);
    expect(section.suggestions()).toBe(component.suggestionsFacade);
    expect(section.errorMap()).toBe(component.errorMap);
    expect(section.externalErrors()).toBe(component.vm().errorSummary);
  });

  it('passes the duration group and suggestions facade to the section', () => {
    component.form.controls.report.setValue('duration');
    fixture.detectChanges();

    const section = fixture.debugElement.query(
      By.directive(DurationSectionComponent),
    ).componentInstance as DurationSectionComponent;

    expect(section.group()).toBe(component.durationGroup);
    expect(section.suggestions()).toBe(component.suggestionsFacade);
    expect(section.errorMap()).toBe(component.errorMap);
    expect(section.externalErrors()).toBe(component.vm().errorSummary);
  });

  it('createPpiReport delegates to the PPI request mapper and start helper', () => {
    reportsApiMock.createPrivateProsecutorsIndexReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(of(completedJob));

    component.form.controls.report.setValue('private-prosecutors-index');
    component.ppiGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      applicantOrg: '  Org Ltd  ',
      applicantFirst: '  Jane  ',
      applicantLast: '  Smith  ',
      standardApplicantName: '  Standard  ',
      respondentFirst: '  John  ',
      respondentSurname: '  Doe  ',
      respondentOrg: '  Resp Org  ',
      court: ' A1 ',
    });
    fixture.detectChanges();

    const harness = component as unknown as ReportsHarness;
    const startCreatePpiReportSpy = jest.spyOn(harness, 'startCreatePpiReport');

    harness.createPpiReport();

    expect(startCreatePpiReportSpy).toHaveBeenCalledWith({
      privateProsecutorsIndexFilterDto: {
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
        applicantOrganisationName: 'Org Ltd',
        applicantFirstName: 'Jane',
        applicantSurname: 'Smith',
        standardApplicantName: 'Standard',
        respondentFirstName: 'John',
        respondentSurname: 'Doe',
        respondentOrganisationName: 'Resp Org',
        location: {
          courtLocationCode: 'A1',
        },
      },
    });
  });

  it('startCreatePpiReport stores the request and begins report creation state', () => {
    reportsApiMock.createPrivateProsecutorsIndexReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(of(completedJob));

    const request = {
      privateProsecutorsIndexFilterDto: {
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      },
    };

    const harness = component as unknown as ReportsHarness;
    const stopReportCreateSpy = jest.spyOn(harness, 'stopReportCreate');
    const stopReportPollingSpy = jest.spyOn(harness, 'stopReportPolling');
    const showReportProgressSpy = jest.spyOn(harness, 'showReportProgress');

    harness.startCreatePpiReport(request);

    expect(stopReportCreateSpy).toHaveBeenCalledTimes(1);
    expect(stopReportPollingSpy).toHaveBeenCalledTimes(1);
    expect(showReportProgressSpy).toHaveBeenCalledTimes(1);
    expect(harness.createPpiRequest()).toEqual(request);
    expect(component.vm().reportFeedback).toEqual({ kind: 'progress' });
  });

  it('onDownload creates a private prosecutors index report request', () => {
    const createJob$ = new Subject<HttpResponse<JobAcknowledgement>>();
    reportsApiMock.createPrivateProsecutorsIndexReport.mockReturnValue(
      createJob$,
    );

    component.form.controls.report.setValue('private-prosecutors-index');
    component.ppiGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      applicantOrg: '  Org Ltd  ',
      applicantFirst: '  Jane  ',
      applicantLast: '  Smith  ',
      standardApplicantName: '  Standard  ',
      respondentFirst: '  John  ',
      respondentSurname: '  Doe  ',
      respondentOrg: '  Resp Org  ',
      court: ' A1 ',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([]);
    expect(
      reportsApiMock.createPrivateProsecutorsIndexReport,
    ).toHaveBeenCalledWith(
      {
        privateProsecutorsIndexFilterDto: {
          dateFrom: '2026-01-01',
          dateTo: '2026-01-31',
          applicantOrganisationName: 'Org Ltd',
          applicantFirstName: 'Jane',
          applicantSurname: 'Smith',
          standardApplicantName: 'Standard',
          respondentFirstName: 'John',
          respondentSurname: 'Doe',
          respondentOrganisationName: 'Resp Org',
          location: {
            courtLocationCode: 'A1',
          },
        },
      },
      'response',
      false,
      {
        httpHeaderAccept: 'application/vnd.hmcts.appreg.v1+json',
        transferCache: false,
      },
    );
  });

  it('calls onDownload when the download button is clicked', () => {
    component.form.controls.report.setValue('activity-audit');
    fixture.detectChanges();

    const onDownload = jest.spyOn(component, 'onDownload');
    const button = fixture.debugElement.query(By.css('button.govuk-button'));

    button.triggerEventHandler('click');

    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it('shows date errors for the selected report on download', () => {
    component.form.controls.report.setValue('activity-audit');
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([
      { id: 'dateFrom', href: '#date-from', text: 'Enter date from' },
      { id: 'dateTo', href: '#date-to', text: 'Enter date to' },
      {
        id: 'activity',
        href: '#activity',
        text: 'At least 1 activity is required',
      },
    ]);
    expect(
      fixture.nativeElement.querySelector('app-error-summary'),
    ).toBeTruthy();
    expect(
      fixture.nativeElement
        .querySelector('#date-from-day')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
  });

  it('uses date input validation text for partially entered dates', () => {
    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      activity: ['REPORT_DOWNLOADED'],
    });
    fixture.detectChanges();

    const dateFrom = fixture.debugElement.queryAll(
      By.directive(DateInputComponent),
    )[0].componentInstance as DateInputComponent;

    dateFrom.dateForm.setValue({ day: '1', month: '', year: '2026' });
    fixture.detectChanges();

    component.onDownload();

    expect(component.vm().errorSummary).toEqual([
      {
        id: 'dateFrom',
        href: '#date-from',
        text: 'Date from must include a month',
      },
      { id: 'dateTo', href: '#date-to', text: 'Enter date to' },
    ]);
  });

  it('shows an activity required error on download', () => {
    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([
      {
        id: 'activity',
        href: '#activity',
        text: 'At least 1 activity is required',
      },
    ]);
    expect(
      fixture.nativeElement.querySelector('#activity-error')?.textContent,
    ).toContain('At least 1 activity is required');
    expect(
      fixture.nativeElement
        .querySelector('input#activity')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
  });

  it('blocks activity audit download when date to is before date from', () => {
    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
      activity: ['REPORT_DOWNLOADED'],
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([
      {
        id: 'dateTo',
        href: '#date-to',
        text: 'Date to must be on or after Date from',
      },
    ]);
    expect(
      fixture.nativeElement.querySelector('#date-to-error')?.textContent,
    ).toContain('Date to must be on or after Date from');
    expect(
      fixture.nativeElement
        .querySelector('#date-to-day')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
  });

  it('updates live report filters while retaining the last submitted errors', () => {
    reportsApiMock.createActivityAuditReport.mockReturnValue(
      new Subject<HttpResponse<JobAcknowledgement>>(),
    );
    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
      activity: ['REPORT_DOWNLOADED'],
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const month = root.querySelector<HTMLInputElement>('#date-from-month')!;
    month.value = '1';
    month.dispatchEvent(new Event('input', { bubbles: true }));
    component.activityAuditGroup.controls.activity.setValue([]);
    fixture.detectChanges();

    expect(component.activityAuditGroup.get('dateFrom')?.value).toBe(
      '2026-01-01',
    );
    expect(root.querySelector('#date-to-error')?.textContent).toContain(
      'Date to must be on or after Date from',
    );
    expect(
      root.querySelector('#date-to-day')?.getAttribute('aria-invalid'),
    ).toBe('true');
    expect(root.querySelector('#activity-error')).toBeNull();

    component.onDownload();
    fixture.detectChanges();
    expect(root.querySelector('#date-to-error')).toBeNull();
    expect(root.querySelector('#activity-error')).not.toBeNull();

    component.onClearFilters();
    fixture.detectChanges();
    expect(root.querySelector('#activity-error')).toBeNull();
  });

  it('clears previous errors when the selected report is valid', () => {
    const createJob$ = new Subject<HttpResponse<JobAcknowledgement>>();
    reportsApiMock.createActivityAuditReport.mockReturnValue(createJob$);

    component.form.controls.report.setValue('activity-audit');
    fixture.detectChanges();

    component.onDownload();
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      activity: ['REPORT_DOWNLOADED'],
    });

    component.onDownload();

    expect(component.vm().errorSummary).toEqual([]);
  });

  it('shows a search warrants court suggestion error on download', () => {
    component.form.controls.report.setValue('search-warrants');
    component.searchWarrantsGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.suggestionsFacade.setCourthouseSearch('Missing Court');
    component.suggestionsFacade.onCourthouseInputChange();

    component.onDownload();

    expect(component.vm().errorSummary).toEqual([
      { id: 'court', href: '#court', text: 'Court location not found' },
    ]);
  });

  it('does not require search warrants court, other location, or CJA', () => {
    const createJob$ = new Subject<HttpResponse<JobAcknowledgement>>();
    reportsApiMock.createSearchWarrantsReport.mockReturnValue(createJob$);

    component.form.controls.report.setValue('search-warrants');
    component.searchWarrantsGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([]);
    expect(reportsApiMock.createSearchWarrantsReport).toHaveBeenCalledWith(
      {
        searchWarrantsReportFilterDto: {
          dateFrom: '2026-01-01',
          dateTo: '2026-01-31',
        },
      },
      'response',
      false,
      {
        httpHeaderAccept: 'application/vnd.hmcts.appreg.v1+json',
        transferCache: false,
      },
    );
  });

  it('does not require duration court, other location, or CJA', () => {
    const createJob$ = new Subject<HttpResponse<JobAcknowledgement>>();
    reportsApiMock.createDurationReport.mockReturnValue(createJob$);

    component.form.controls.report.setValue('duration');
    component.durationGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([]);
    expect(reportsApiMock.createDurationReport).toHaveBeenCalledWith(
      {
        durationFilterDto: {
          dateFrom: '2026-01-01',
          dateTo: '2026-01-31',
        },
      },
      'response',
      false,
      {
        httpHeaderAccept: 'application/vnd.hmcts.appreg.v1+json',
        transferCache: false,
      },
    );
  });

  it('highlights the search warrants court suggestion when it has an error', () => {
    component.form.controls.report.setValue('search-warrants');
    component.searchWarrantsGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.suggestionsFacade.setCourthouseSearch('Missing Court');
    component.suggestionsFacade.onCourthouseInputChange();

    component.onDownload();
    fixture.detectChanges();

    expect(
      fixture.nativeElement
        .querySelector('input#court')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
  });

  it('highlights the search warrants CJA suggestion when it has an error', () => {
    component.form.controls.report.setValue('search-warrants');
    component.searchWarrantsGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      otherLocation: 'Somewhere',
    });
    fixture.detectChanges();

    component.suggestionsFacade.setCjaSearch('Missing CJA');
    component.suggestionsFacade.onCjaInputChange();

    component.onDownload();
    fixture.detectChanges();

    expect(
      fixture.nativeElement
        .querySelector('input#cja')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
  });

  it('keeps one active location binding after repeated switches between reports with location fields', () => {
    for (let i = 0; i < 3; i++) {
      component.form.controls.report.setValue('duration');
      component.form.controls.report.setValue('fees');
    }
    component.form.controls.report.setValue('duration');

    const inactive = component.feesGroup;
    inactive.controls.court.setValue('A1');
    expect(inactive.controls.otherLocation.enabled).toBe(true);

    const active = component.durationGroup;
    const disable = jest.spyOn(active.controls.otherLocation, 'disable');
    active.controls.court.setValue('A1');
    expect(active.controls.otherLocation.disabled).toBe(true);
    expect(disable).toHaveBeenCalledTimes(1);

    active.controls.court.setValue('');
    expect(active.controls.otherLocation.enabled).toBe(true);
    active.controls.cja.setValue('C1');
    expect(active.controls.court.disabled).toBe(true);
  });

  it.each(['activity-audit', null] as const)(
    'disposes location bindings when switching to %s and rebinds on return',
    (report) => {
      component.form.controls.report.setValue('duration');
      const group = component.durationGroup;
      component.form.controls.report.setValue(report);
      group.controls.court.setValue('A1');
      expect(group.controls.otherLocation.enabled).toBe(true);

      component.form.controls.report.setValue('duration');
      expect(group.controls.otherLocation.disabled).toBe(true);
      group.controls.court.setValue('');
      expect(group.controls.otherLocation.enabled).toBe(true);
    },
  );

  it('preserves date from and date to when switching to list maintenance', () => {
    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    component.form.controls.report.setValue('list-maintenance');

    expect(component.listMaintenanceGroup.value).toEqual(
      expect.objectContaining({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      }),
    );
  });

  it('preserves date from and date to when switching to search warrants', () => {
    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    component.form.controls.report.setValue('search-warrants');

    expect(component.searchWarrantsGroup.value).toEqual(
      expect.objectContaining({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      }),
    );
  });

  it('preserves date from and date to when switching to workload', () => {
    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    component.form.controls.report.setValue('workload');

    expect(component.workloadGroup.value).toEqual(
      expect.objectContaining({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      }),
    );
  });

  it('preserves date from and date to when switching to duration', () => {
    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });

    component.form.controls.report.setValue('duration');

    expect(component.durationGroup.value).toEqual(
      expect.objectContaining({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      }),
    );
  });

  it('clears validation state when switching report type', () => {
    component.form.controls.report.setValue('list-maintenance');
    component.listMaintenanceGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().submitted).toBe(true);
    expect(component.vm().errorSummary).toEqual([
      {
        id: 'dateTo',
        href: '#list-date-to',
        text: 'Date to must be on or after Date from',
      },
    ]);

    component.form.controls.report.setValue('activity-audit');
    fixture.detectChanges();

    expect(component.vm().submitted).toBe(false);
    expect(component.vm().errorSummary).toEqual([]);
    expect(component.vm().reportFeedback).toBeNull();
    expect(component.activityAuditGroup.value).toEqual(
      expect.objectContaining({
        dateFrom: '2026-02-01',
        dateTo: '2026-01-31',
      }),
    );
    expect(
      fixture.nativeElement.querySelector('app-error-summary'),
    ).toBeFalsy();
    expect(
      fixture.nativeElement
        .querySelector('#date-to-day')
        ?.classList.contains('govuk-input--error'),
    ).toBe(false);
  });

  it('clears the selected report filters and validation state', () => {
    component.form.controls.report.setValue('workload');
    component.workloadGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
    });
    component.suggestionsFacade.selectCourthouse({
      courtId: 1,
      locationCode: 'A1',
      name: 'Alpha Court',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().submitted).toBe(true);
    expect(component.vm().errorSummary).toHaveLength(1);
    expect(component.suggestionsFacade.courthouseSearch()).toBe(
      'A1 - Alpha Court',
    );
    expect(component.workloadGroup.get('otherLocation')?.disabled).toBe(true);
    expect(component.workloadGroup.get('cja')?.disabled).toBe(true);

    component.onClearFilters();
    fixture.detectChanges();

    expect(component.form.controls.report.value).toBe('workload');
    expect(component.vm().submitted).toBe(false);
    expect(component.vm().errorSummary).toEqual([]);
    expect(component.vm().reportFeedback).toBeNull();
    expect(component.suggestionsFacade.courthouseSearch()).toBe('');
    expect(component.suggestionsFacade.cjaSearch()).toBe('');
    expect(component.workloadGroup.getRawValue()).toEqual({
      dateFrom: null,
      dateTo: null,
      court: '',
      otherLocation: '',
      cja: '',
    });
    expect(component.workloadGroup.get('court')?.enabled).toBe(true);
    expect(component.workloadGroup.get('otherLocation')?.enabled).toBe(true);
    expect(component.workloadGroup.get('cja')?.enabled).toBe(true);
    expect(
      fixture.nativeElement.querySelector('app-error-summary'),
    ).toBeFalsy();
  });

  it('clears private prosecutors index filters and validation state', () => {
    component.form.controls.report.setValue('private-prosecutors-index');
    component.ppiGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
      applicantOrg: '  Org Ltd  ',
      applicantFirst: '  Jane  ',
      applicantLast: '  Smith  ',
      standardApplicantName: '  Standard  ',
      respondentFirst: '  John  ',
      respondentSurname: '  Doe  ',
      respondentOrg: '  Resp Org  ',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().submitted).toBe(true);
    expect(component.vm().errorSummary).toHaveLength(1);

    component.onClearFilters();
    fixture.detectChanges();

    expect(component.form.controls.report.value).toBe(
      'private-prosecutors-index',
    );
    expect(component.vm().submitted).toBe(false);
    expect(component.vm().errorSummary).toEqual([]);
    expect(component.vm().reportFeedback).toBeNull();
    expect(component.ppiGroup.getRawValue()).toEqual({
      dateFrom: null,
      dateTo: null,
      applicantOrg: '',
      applicantFirst: '',
      applicantLast: '',
      standardApplicantName: '',
      respondentFirst: '',
      respondentSurname: '',
      respondentOrg: '',
      court: '',
      otherLocation: '',
      cja: '',
    });
  });

  it('blocks list maintenance download when date to is before date from', () => {
    component.form.controls.report.setValue('list-maintenance');
    component.listMaintenanceGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([
      {
        id: 'dateTo',
        href: '#list-date-to',
        text: 'Date to must be on or after Date from',
      },
    ]);
    expect(
      fixture.nativeElement.querySelector('#list-date-to-error')?.textContent,
    ).toContain('Date to must be on or after Date from');
    expect(
      fixture.nativeElement
        .querySelector('#list-date-to-day')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
    expect(reportsApiMock.createListMaintenanceReport).not.toHaveBeenCalled();
  });

  it('blocks search warrants download when date to is before date from', () => {
    component.form.controls.report.setValue('search-warrants');
    component.searchWarrantsGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([
      {
        id: 'dateTo',
        href: '#list-date-to',
        text: 'Date to must be on or after Date from',
      },
    ]);
    expect(
      fixture.nativeElement.querySelector('#list-date-to-error')?.textContent,
    ).toContain('Date to must be on or after Date from');
    expect(
      fixture.nativeElement
        .querySelector('#list-date-to-day')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
    expect(reportsApiMock.createSearchWarrantsReport).not.toHaveBeenCalled();
  });

  it('blocks workload download when date to is before date from', () => {
    component.form.controls.report.setValue('workload');
    component.workloadGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([
      {
        id: 'dateTo',
        href: '#list-date-to',
        text: 'Date to must be on or after Date from',
      },
    ]);
    expect(
      fixture.nativeElement.querySelector('#list-date-to-error')?.textContent,
    ).toContain('Date to must be on or after Date from');
    expect(
      fixture.nativeElement
        .querySelector('#list-date-to-day')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
    expect(reportsApiMock.createWorkloadReport).not.toHaveBeenCalled();
  });

  it('blocks duration download when date to is before date from', () => {
    component.form.controls.report.setValue('duration');
    component.durationGroup.patchValue({
      dateFrom: '2026-02-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().errorSummary).toEqual([
      {
        id: 'dateTo',
        href: '#list-date-to',
        text: 'Date to must be on or after Date from',
      },
    ]);
    expect(
      fixture.nativeElement.querySelector('#list-date-to-error')?.textContent,
    ).toContain('Date to must be on or after Date from');
    expect(
      fixture.nativeElement
        .querySelector('#list-date-to-day')
        ?.classList.contains('govuk-input--error'),
    ).toBe(true);
    expect(reportsApiMock.createDurationReport).not.toHaveBeenCalled();
  });

  it('enforces workload location mutual exclusivity in the form controls', () => {
    component.form.controls.report.setValue('workload');
    fixture.detectChanges();

    component.workloadGroup.get('court')?.setValue('A1');
    fixture.detectChanges();

    expect(component.workloadGroup.get('otherLocation')?.disabled).toBe(true);
    expect(component.workloadGroup.get('cja')?.disabled).toBe(true);
    expect(
      (
        fixture.nativeElement.querySelector(
          '#other-location',
        ) as HTMLInputElement | null
      )?.disabled,
    ).toBe(true);

    component.workloadGroup.get('court')?.setValue('');
    component.workloadGroup.get('otherLocation')?.setValue('Annex');
    fixture.detectChanges();

    expect(component.workloadGroup.get('court')?.disabled).toBe(true);
    expect(component.workloadGroup.get('cja')?.enabled).toBe(true);
  });

  it('preserves legacy CJA-only search warrants location behaviour', () => {
    component.form.controls.report.setValue('search-warrants');
    fixture.detectChanges();

    component.searchWarrantsGroup.get('cja')?.setValue('C1');
    fixture.detectChanges();

    expect(component.searchWarrantsGroup.get('court')?.disabled).toBe(true);
    expect(component.searchWarrantsGroup.get('otherLocation')?.enabled).toBe(
      true,
    );
    expect(component.searchWarrantsGroup.get('cja')?.enabled).toBe(true);
  });

  it('keeps workload CJA disabled after switching away and back when court has a value', () => {
    component.form.controls.report.setValue('workload');
    fixture.detectChanges();

    component.workloadGroup.get('court')?.setValue('A1');
    fixture.detectChanges();

    expect(component.workloadGroup.get('cja')?.disabled).toBe(true);
    expect(
      (
        fixture.nativeElement.querySelector(
          'input#cja',
        ) as HTMLInputElement | null
      )?.disabled,
    ).toBe(true);

    component.form.controls.report.setValue('search-warrants');
    fixture.detectChanges();
    component.form.controls.report.setValue('workload');
    fixture.detectChanges();

    expect(component.workloadGroup.get('court')?.value).toBe('A1');
    expect(component.workloadGroup.get('cja')?.disabled).toBe(true);
    expect(
      (
        fixture.nativeElement.querySelector(
          'input#cja',
        ) as HTMLInputElement | null
      )?.disabled,
    ).toBe(true);
  });

  it('keeps workload court disabled after switching away and back when CJA has a value', () => {
    component.form.controls.report.setValue('workload');
    fixture.detectChanges();

    component.workloadGroup.get('cja')?.setValue('C1');
    fixture.detectChanges();

    expect(component.workloadGroup.get('court')?.disabled).toBe(true);
    expect(
      (
        fixture.nativeElement.querySelector(
          'input#court',
        ) as HTMLInputElement | null
      )?.disabled,
    ).toBe(true);

    component.form.controls.report.setValue('search-warrants');
    fixture.detectChanges();
    component.form.controls.report.setValue('workload');
    fixture.detectChanges();

    expect(component.workloadGroup.get('cja')?.value).toBe('C1');
    expect(component.workloadGroup.get('court')?.disabled).toBe(true);
    expect(
      (
        fixture.nativeElement.querySelector(
          'input#court',
        ) as HTMLInputElement | null
      )?.disabled,
    ).toBe(true);
  });

  it('preserves legacy CJA-only duration location behaviour', () => {
    component.form.controls.report.setValue('duration');
    fixture.detectChanges();

    component.durationGroup.get('cja')?.setValue('C1');
    fixture.detectChanges();

    expect(component.durationGroup.get('court')?.disabled).toBe(true);
    expect(component.durationGroup.get('otherLocation')?.enabled).toBe(true);
    expect(component.durationGroup.get('cja')?.enabled).toBe(true);
  });

  it('shows report progress while the list maintenance job request is pending', () => {
    const createJob$ = new Subject<HttpResponse<JobAcknowledgement>>();
    reportsApiMock.createListMaintenanceReport.mockReturnValue(createJob$);

    component.form.controls.report.setValue('list-maintenance');
    component.listMaintenanceGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().reportFeedback).toEqual({ kind: 'progress' });
    expect(
      fixture.nativeElement.querySelector('app-async-job-progress')
        ?.textContent,
    ).toContain('Report in progress');
    const reportRadios = Array.from<HTMLInputElement>(
      fixture.nativeElement.querySelectorAll(
        'app-report-selector input[type="radio"]',
      ),
    );
    expect(reportRadios.length).toBeGreaterThan(0);
    expect(reportRadios.every((input) => input.disabled)).toBe(true);

    const reportActionButtons = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('.govuk-button-group button'),
    ).filter((button) =>
      ['Download CSV', 'Clear filters'].includes(
        button.textContent?.trim() ?? '',
      ),
    );
    expect(reportActionButtons).toHaveLength(2);
    expect(reportActionButtons.every((button) => button.disabled)).toBe(true);
  });

  it('prevents duplicate list maintenance create requests while progress is active', () => {
    const createJob$ = new Subject<HttpResponse<JobAcknowledgement>>();
    reportsApiMock.createListMaintenanceReport.mockReturnValue(createJob$);

    component.form.controls.report.setValue('list-maintenance');
    component.listMaintenanceGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    component.onDownload();
    fixture.detectChanges();

    expect(reportsApiMock.createListMaintenanceReport).toHaveBeenCalledTimes(1);
    expect(
      fixture.nativeElement.querySelector('button.govuk-button')?.disabled,
    ).toBe(true);
  });

  it('shows report error and re-enables download when the fees create request fails', () => {
    reportsApiMock.createFeesReport.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            statusText: 'Server Error',
          }),
      ),
    );

    component.form.controls.report.setValue('fees');
    component.feesGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report generation failed',
      items: [
        {
          text: 'There was a problem generating the report. Try again later.',
        },
      ],
    });
    expect(component.vm().errorSummary).toEqual([]);
    expect(
      fixture.nativeElement.querySelector('button.govuk-button')?.disabled,
    ).toBe(false);
    const reportRadios = Array.from<HTMLInputElement>(
      fixture.nativeElement.querySelectorAll(
        'app-report-selector input[type="radio"]',
      ),
    );
    expect(reportRadios.length).toBeGreaterThan(0);
    expect(reportRadios.every((input) => input.disabled)).toBe(false);
  });

  it('shows the backend problem message when a report create request returns 400', () => {
    reportsApiMock.createFeesReport.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            statusText: 'Bad Request',
            error: {
              title: 'Bad Request',
              status: 400,
              detail: 'Invalid report filters',
            },
          }),
      ),
    );

    component.form.controls.report.setValue('fees');
    component.feesGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report generation failed',
      items: [{ text: 'Invalid report filters' }],
    });
    expect(component.vm().errorSummary).toEqual([]);
    expect(
      fixture.nativeElement.querySelector('button.govuk-button')?.disabled,
    ).toBe(false);
  });

  it('shows report error and re-enables download when the fees job acknowledgement contains an error', () => {
    reportsApiMock.createFeesReport.mockReturnValue(
      of(
        new HttpResponse({
          body: {
            ...jobAcknowledgement,
            error_description: 'Fees report could not be started',
          },
          status: 202,
        }),
      ),
    );

    component.form.controls.report.setValue('fees');
    component.feesGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report generation failed',
      items: [{ text: 'Fees report could not be started' }],
    });
    expect(jobPollingFacadeMock.watchJob).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector('button.govuk-button')?.disabled,
    ).toBe(false);
  });

  it('cancels a pending list maintenance create request when switching report type', () => {
    const createJob$ = new Subject<HttpResponse<JobAcknowledgement>>();
    reportsApiMock.createListMaintenanceReport.mockReturnValue(createJob$);

    component.form.controls.report.setValue('list-maintenance');
    component.listMaintenanceGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    component.form.controls.report.setValue('activity-audit');
    createJob$.next(
      new HttpResponse({ body: jobAcknowledgement, status: 202 }),
    );
    fixture.detectChanges();

    expect(jobPollingFacadeMock.watchJob).not.toHaveBeenCalled();
    expect(component.vm().reportFeedback).toBeNull();
  });

  it('creates, polls, and downloads a list maintenance report CSV', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-22T09:30:00'));
    reportsApiMock.createListMaintenanceReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(of(completedJob));
    reportsApiMock.downloadReport.mockReturnValue(
      of(
        new HttpResponse({
          body: new Blob(['header\n'], { type: 'text/csv' }),
          headers: new HttpHeaders({
            'content-disposition':
              'attachment; filename="list-maintenance.csv"',
          }),
          status: 200,
        }),
      ),
    );

    component.form.controls.report.setValue('list-maintenance');
    component.listMaintenanceGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      description: '  Stale lists  ',
      court: 'A1',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(reportsApiMock.createListMaintenanceReport).toHaveBeenCalledWith(
      {
        listMaintenanceFilterDto: {
          dateFrom: '2026-01-01',
          dateTo: '2026-01-31',
          listDescription: 'Stale lists',
          location: { courtLocationCode: 'A1' },
        },
      },
      'response',
      false,
      {
        httpHeaderAccept: 'application/vnd.hmcts.appreg.v1+json',
        transferCache: false,
      },
    );
    expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledWith('job-1', 2000);
    expect(reportsApiMock.downloadReport).toHaveBeenCalledWith(
      { jobId: 'job-1' },
      'response',
      false,
      { httpHeaderAccept: 'text/csv', transferCache: false },
    );
    expect(createObjectUrlSpy).toHaveBeenCalledWith(expect.any(Blob));
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(
      (anchorClickSpy.mock.contexts[0] as HTMLAnchorElement).download,
    ).toBe('list-maintenance-report-2026-05-22.csv');
    expect(component.vm().reportFeedback).toEqual({
      kind: 'success',
      heading: 'Report downloaded',
      body: 'The list maintenance report has downloaded.',
    });
    expect(
      fixture.nativeElement.querySelector('app-success-banner')?.textContent,
    ).toContain('Report downloaded');
  });

  it('creates, polls, and downloads a search warrants report CSV', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-22T09:30:00'));
    reportsApiMock.createSearchWarrantsReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(of(completedJob));
    reportsApiMock.downloadReport.mockReturnValue(
      of(
        new HttpResponse({
          body: new Blob(['header\n'], { type: 'text/csv' }),
          headers: new HttpHeaders({
            'content-disposition': 'attachment; filename="search-warrants.csv"',
          }),
          status: 200,
        }),
      ),
    );

    component.form.controls.report.setValue('search-warrants');
    component.searchWarrantsGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      cja: ' C1 ',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(reportsApiMock.createSearchWarrantsReport).toHaveBeenCalledWith(
      {
        searchWarrantsReportFilterDto: {
          dateFrom: '2026-01-01',
          dateTo: '2026-01-31',
          location: {
            cjaCode: 'C1',
          },
        },
      },
      'response',
      false,
      {
        httpHeaderAccept: 'application/vnd.hmcts.appreg.v1+json',
        transferCache: false,
      },
    );
    expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledWith('job-1', 2000);
    expect(reportsApiMock.downloadReport).toHaveBeenCalledWith(
      { jobId: 'job-1' },
      'response',
      false,
      { httpHeaderAccept: 'text/csv', transferCache: false },
    );
    expect(createObjectUrlSpy).toHaveBeenCalledWith(expect.any(Blob));
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(
      (anchorClickSpy.mock.contexts[0] as HTMLAnchorElement).download,
    ).toBe('search-warrants-report-2026-05-22.csv');
    expect(component.vm().reportFeedback).toEqual({
      kind: 'success',
      heading: 'Report downloaded',
      body: 'The search warrants report has downloaded.',
    });
  });

  it('creates, polls, and downloads a workload report CSV', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-22T09:30:00'));
    reportsApiMock.createWorkloadReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(of(completedJob));
    reportsApiMock.downloadReport.mockReturnValue(
      of(
        new HttpResponse({
          body: new Blob(['header\n'], { type: 'text/csv' }),
          headers: new HttpHeaders({
            'content-disposition': 'attachment; filename="workload.csv"',
          }),
          status: 200,
        }),
      ),
    );

    component.form.controls.report.setValue('workload');
    component.workloadGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      otherLocation: '  Annex  ',
      cja: ' C1 ',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(reportsApiMock.createWorkloadReport).toHaveBeenCalledWith(
      {
        workloadFilterDto: {
          dateFrom: '2026-01-01',
          dateTo: '2026-01-31',
          location: {
            otherLocationDescription: 'Annex',
            cjaCode: 'C1',
          },
        },
      },
      'response',
      false,
      {
        httpHeaderAccept: 'application/vnd.hmcts.appreg.v1+json',
        transferCache: false,
      },
    );
    expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledWith('job-1', 2000);
    expect(reportsApiMock.downloadReport).toHaveBeenCalledWith(
      { jobId: 'job-1' },
      'response',
      false,
      { httpHeaderAccept: 'text/csv', transferCache: false },
    );
    expect(createObjectUrlSpy).toHaveBeenCalledWith(expect.any(Blob));
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(
      (anchorClickSpy.mock.contexts[0] as HTMLAnchorElement).download,
    ).toBe('workload-report-2026-05-22.csv');
    expect(component.vm().reportFeedback).toEqual({
      kind: 'success',
      heading: 'Report downloaded',
      body: 'The workload report has downloaded.',
    });
  });

  it('creates, polls, and downloads an activity audit report CSV', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-22T09:30:00'));
    reportsApiMock.createActivityAuditReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(of(completedJob));
    reportsApiMock.downloadReport.mockReturnValue(
      of(
        new HttpResponse({
          body: new Blob(['header\n'], { type: 'text/csv' }),
          headers: new HttpHeaders({
            'content-disposition': 'attachment; filename="activity-audit.csv"',
          }),
          status: 200,
        }),
      ),
    );

    component.form.controls.report.setValue('activity-audit');
    component.activityAuditGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      username: '  user.one  ',
      activity: ['REPORT_DOWNLOADED', 'REPORT_CREATED'],
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(reportsApiMock.createActivityAuditReport).toHaveBeenCalledWith(
      {
        activityAuditFilterDto: {
          dateFrom: '2026-01-01',
          dateTo: '2026-01-31',
          username: 'user.one',
          activityTypes: ['REPORT_DOWNLOADED', 'REPORT_CREATED'],
        },
      },
      'response',
      false,
      {
        httpHeaderAccept: 'application/vnd.hmcts.appreg.v1+json',
        transferCache: false,
      },
    );
    expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledWith('job-1', 2000);
    expect(reportsApiMock.downloadReport).toHaveBeenCalledWith(
      { jobId: 'job-1' },
      'response',
      false,
      { httpHeaderAccept: 'text/csv', transferCache: false },
    );
    expect(createObjectUrlSpy).toHaveBeenCalledWith(expect.any(Blob));
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(
      (anchorClickSpy.mock.contexts[0] as HTMLAnchorElement).download,
    ).toBe('activity-audit-report-2026-05-22.csv');
    expect(component.vm().reportFeedback).toEqual({
      kind: 'success',
      heading: 'Report downloaded',
      body: 'The activity audit report has downloaded.',
    });
  });

  it.each([
    ['duration', 'duration', 'createDurationReport', 'duration', false],
    [
      'combined-application-list',
      'combinedApplicationList',
      'createCombinedApplicationListReport',
      'combined application list',
      false,
    ],
    [
      'combined-application-list',
      'combinedApplicationList',
      'createCombinedApplicationListReport',
      'combined application list',
      true,
    ],
  ] as const)(
    'creates, polls, and downloads the %s report CSV',
    (report, group, createMethod, label, repeatListDetails) => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-05-22T09:30:00'));
      reportsApiMock[createMethod].mockReturnValue(
        of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
      );
      jobPollingFacadeMock.watchJob.mockReturnValue(of(completedJob));
      reportsApiMock.downloadReport.mockReturnValue(
        of(
          new HttpResponse({
            body: new Blob(['header\n'], { type: 'text/csv' }),
            headers: new HttpHeaders({
              'content-disposition': 'attachment; filename="duration.csv"',
            }),
            status: 200,
          }),
        ),
      );

      component.form.controls.report.setValue(report);
      component.form.controls[group].patchValue({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
        otherLocation: '  Annex  ',
        cja: ' C1 ',
      });
      fixture.detectChanges();
      if (group === 'combinedApplicationList') {
        const checkbox: HTMLInputElement = fixture.nativeElement.querySelector(
          '#repeat-list-details',
        );
        const advanced = checkbox.closest('details');
        expect(advanced?.querySelector('summary')?.textContent).toContain(
          'Advanced',
        );
        const labels = advanced?.querySelectorAll('label');
        expect(labels?.[labels.length - 1]?.htmlFor).toBe(
          'repeat-list-details',
        );
        expect(checkbox.checked).toBe(false);
        if (repeatListDetails) {
          checkbox.click();
        }
      }

      component.onDownload();
      fixture.detectChanges();

      const dateAndLocation = {
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
        location: {
          otherLocationDescription: 'Annex',
          cjaCode: 'C1',
        },
      };
      expect(reportsApiMock[createMethod]).toHaveBeenCalledWith(
        group === 'combinedApplicationList'
          ? {
              combinedApplicationListFilterDto: {
                ...dateAndLocation,
                repeatListDetails,
              },
            }
          : { durationFilterDto: dateAndLocation },
        'response',
        false,
        {
          httpHeaderAccept: 'application/vnd.hmcts.appreg.v1+json',
          transferCache: false,
        },
      );
      expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledWith('job-1', 2000);
      expect(reportsApiMock.downloadReport).toHaveBeenCalledWith(
        { jobId: 'job-1' },
        'response',
        false,
        { httpHeaderAccept: 'text/csv', transferCache: false },
      );
      expect(createObjectUrlSpy).toHaveBeenCalledWith(expect.any(Blob));
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(
        (anchorClickSpy.mock.contexts[0] as HTMLAnchorElement).download,
      ).toBe(`${report}-report-2026-05-22.csv`);
      expect(component.vm().reportFeedback).toEqual({
        kind: 'success',
        heading: 'Report downloaded',
        body: `The ${label} report has downloaded.`,
      });
    },
  );

  it.each<[string, PolledJobStatus['state'], string, string]>([
    [
      'FAILED',
      'failed',
      'Report generation failed',
      'Backend failed the workload report',
    ],
  ])(
    'shows the %s workload polling message',
    (rawStatus, state, title, message) => {
      reportsApiMock.createWorkloadReport.mockReturnValue(
        of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
      );
      jobPollingFacadeMock.watchJob.mockReturnValue(
        of({
          ...completedJob,
          rawStatus,
          state,
          message,
        } satisfies PolledJobStatus),
      );

      component.form.controls.report.setValue('workload');
      component.workloadGroup.patchValue({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      });
      fixture.detectChanges();

      component.onDownload();
      fixture.detectChanges();

      expect(component.vm().reportFeedback).toEqual({
        kind: 'error',
        title,
        items: [{ text: message }],
      });
      expect(fixture.nativeElement.textContent).toContain(message);
      expect(reportsApiMock.downloadReport).not.toHaveBeenCalled();
    },
  );

  it('checks the existing report job again without creating another report', () => {
    reportsApiMock.createWorkloadReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob
      .mockReturnValueOnce(
        of({
          ...completedJob,
          rawStatus: 'UNKNOWN',
          state: 'unknown',
          message: 'Status unknown',
        } satisfies PolledJobStatus),
      )
      .mockReturnValueOnce(
        of({
          ...completedJob,
          rawStatus: 'FAILED',
          state: 'failed',
          message: 'Report failed',
        } satisfies PolledJobStatus),
      );

    component.form.controls.report.setValue('workload');
    component.workloadGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();
    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report status unknown',
      items: [
        { text: 'Status unknown' },
        { text: 'Check report status again', href: '#retry-report-status' },
      ],
    });
    expect(component.pendingReportJobId()).toBe('job-1');

    fixture.debugElement
      .query(By.css('a[href="#retry-report-status"]'))
      .nativeElement.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      );
    fixture.detectChanges();

    expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledTimes(2);
    expect(jobPollingFacadeMock.watchJob).toHaveBeenLastCalledWith(
      'job-1',
      2_000,
    );
    expect(reportsApiMock.createWorkloadReport).toHaveBeenCalledTimes(1);
    expect(component.pendingReportJobId()).toBeNull();
    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report generation failed',
      items: [{ text: 'Report failed' }],
    });
  });

  it.each([
    [401, 'You need to sign in to download this report.'],
    [403, 'You do not have permission to download this report.'],
  ])(
    'shows the authorization message when job polling returns HTTP %i',
    (status, message) => {
      reportsApiMock.createWorkloadReport.mockReturnValue(
        of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
      );
      jobPollingFacadeMock.watchJob.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status })),
      );
      component.form.controls.report.setValue('workload');
      component.workloadGroup.patchValue({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      });
      fixture.detectChanges();

      component.onDownload();
      fixture.detectChanges();

      expect(component.vm().reportFeedback).toEqual({
        kind: 'error',
        title: 'Report generation failed',
        items: [{ text: message }],
      });
      expect(component.pendingReportJobId()).toBeNull();
      expect(
        fixture.debugElement.query(By.css('a[href="#retry-report-status"]')),
      ).toBeNull();
    },
  );

  it('starts a new report when Download CSV is selected after an unknown status', () => {
    reportsApiMock.createWorkloadReport
      .mockReturnValueOnce(
        of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
      )
      .mockReturnValueOnce(
        of(
          new HttpResponse({
            body: { ...jobAcknowledgement, id: 'job-2' },
            status: 202,
          }),
        ),
      );
    jobPollingFacadeMock.watchJob
      .mockReturnValueOnce(
        of({
          ...completedJob,
          rawStatus: 'UNKNOWN',
          state: 'unknown',
          message: 'Status unknown',
        } satisfies PolledJobStatus),
      )
      .mockReturnValueOnce(
        of({
          ...completedJob,
          id: 'job-2',
          rawStatus: 'FAILED',
          state: 'failed',
          message: 'Second report failed',
        } satisfies PolledJobStatus),
      );

    component.form.controls.report.setValue('workload');
    component.workloadGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();
    component.onDownload();
    fixture.detectChanges();

    expect(component.pendingReportJobId()).toBe('job-1');
    component.onDownload();
    fixture.detectChanges();

    expect(reportsApiMock.createWorkloadReport).toHaveBeenCalledTimes(2);
    expect(jobPollingFacadeMock.watchJob).toHaveBeenLastCalledWith(
      'job-2',
      2_000,
    );
    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report generation failed',
      items: [{ text: 'Second report failed' }],
    });
  });

  it.each([
    [401, 'You need to sign in to download this report.'],
    [403, 'You do not have permission to download this report.'],
    [500, 'There was a problem generating the report. Try again later.'],
  ])(
    'shows the workload request error message for HTTP %i',
    (status, message) => {
      reportsApiMock.createWorkloadReport.mockReturnValue(
        throwError(() => ({ status })),
      );

      component.form.controls.report.setValue('workload');
      component.workloadGroup.patchValue({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      });
      fixture.detectChanges();

      component.onDownload();
      fixture.detectChanges();

      expect(component.vm().reportFeedback).toEqual({
        kind: 'error',
        title: 'Report generation failed',
        items: [{ text: message }],
      });
    },
  );

  it('shows the backend message when duration polling fails', () => {
    reportsApiMock.createDurationReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(
      of({
        ...completedJob,
        rawStatus: 'FAILED',
        state: 'failed',
        message: 'Backend failed the duration report',
      } satisfies PolledJobStatus),
    );

    component.form.controls.report.setValue('duration');
    component.durationGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report generation failed',
      items: [{ text: 'Backend failed the duration report' }],
    });
    expect(fixture.nativeElement.textContent).toContain(
      'Backend failed the duration report',
    );
    expect(reportsApiMock.downloadReport).not.toHaveBeenCalled();
  });

  it.each([
    [401, 'You need to sign in to download this report.'],
    [403, 'You do not have permission to download this report.'],
    [500, 'There was a problem generating the report. Try again later.'],
  ])(
    'shows the duration request error message for HTTP %i',
    (status, message) => {
      reportsApiMock.createDurationReport.mockReturnValue(
        throwError(() => ({ status })),
      );

      component.form.controls.report.setValue('duration');
      component.durationGroup.patchValue({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      });
      fixture.detectChanges();

      component.onDownload();
      fixture.detectChanges();

      expect(component.vm().reportFeedback).toEqual({
        kind: 'error',
        title: 'Report generation failed',
        items: [{ text: message }],
      });
    },
  );

  it('shows the backend message when search warrants polling fails', () => {
    reportsApiMock.createSearchWarrantsReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(
      of({
        ...completedJob,
        rawStatus: 'FAILED',
        state: 'failed',
        message: 'Backend failed the search warrants report',
      } satisfies PolledJobStatus),
    );

    component.form.controls.report.setValue('search-warrants');
    component.searchWarrantsGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report generation failed',
      items: [{ text: 'Backend failed the search warrants report' }],
    });
    expect(fixture.nativeElement.textContent).toContain(
      'Backend failed the search warrants report',
    );
    expect(reportsApiMock.downloadReport).not.toHaveBeenCalled();
  });

  it.each([
    [401, 'You need to sign in to download this report.'],
    [403, 'You do not have permission to download this report.'],
    [500, 'There was a problem generating the report. Try again later.'],
  ])(
    'shows the search warrants request error message for HTTP %i',
    (status, message) => {
      reportsApiMock.createSearchWarrantsReport.mockReturnValue(
        throwError(() => ({ status })),
      );

      component.form.controls.report.setValue('search-warrants');
      component.searchWarrantsGroup.patchValue({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      });
      fixture.detectChanges();

      component.onDownload();
      fixture.detectChanges();

      expect(component.vm().reportFeedback).toEqual({
        kind: 'error',
        title: 'Report generation failed',
        items: [{ text: message }],
      });
    },
  );

  it('shows the backend message when list maintenance polling fails', () => {
    reportsApiMock.createListMaintenanceReport.mockReturnValue(
      of(new HttpResponse({ body: jobAcknowledgement, status: 202 })),
    );
    jobPollingFacadeMock.watchJob.mockReturnValue(
      of({
        ...completedJob,
        rawStatus: 'FAILED',
        state: 'failed',
        message: 'Backend failed the report',
      } satisfies PolledJobStatus),
    );

    component.form.controls.report.setValue('list-maintenance');
    component.listMaintenanceGroup.patchValue({
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
    fixture.detectChanges();

    component.onDownload();
    fixture.detectChanges();

    expect(component.vm().reportFeedback).toEqual({
      kind: 'error',
      title: 'Report generation failed',
      items: [{ text: 'Backend failed the report' }],
    });
    expect(fixture.nativeElement.textContent).toContain(
      'Backend failed the report',
    );
    expect(reportsApiMock.downloadReport).not.toHaveBeenCalled();
  });
});
