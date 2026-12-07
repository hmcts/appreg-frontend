import { HttpResponse, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { ReportPreview } from '@components/reports/report-preview/report-preview.component';
import { JobType, RecentReport, ReportsApi } from '@openapi';

describe('ReportPreview', () => {
  const jobId = 'job-123';
  const report: RecentReport = {
    id: jobId,
    type: JobType.FEES_REPORT,
    completedAt: '2026-12-04T12:30:00Z',
  };

  let fixture: ComponentFixture<ReportPreview>;
  let http: HttpTestingController;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let reportsApi: {
    getRecentReports: jest.Mock;
    downloadReport: jest.Mock;
  };
  let queryParams: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({ jobId }));
    queryParams = new BehaviorSubject(
      convertToParamMap({
        type: report.type,
        completedAt: report.completedAt,
      }),
    );

    reportsApi = {
      getRecentReports: jest.fn().mockReturnValue(of([report])),
      downloadReport: jest.fn(),
    };

    TestBed.configureTestingModule({
      imports: [ReportPreview],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: params,
            queryParamMap: queryParams,
          },
        },
        { provide: ReportsApi, useValue: reportsApi },
      ],
    });

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReportPreview);
    fixture.detectChanges();
    TestBed.tick(); // Runs the component's afterNextRender callback.
  });

  afterEach(() => {
    http.verify();
    fixture.destroy();
  });

  it('downloads the same report shown in the preview', () => {
    http
      .expectOne(`/reports/jobs/${jobId}/preview`)
      .flush('Fees Report\r\nCourt,Amount\r\nOxford,25.00\r\n');
    fixture.detectChanges();

    const createObjectURL = jest.fn(() => 'blob:report-csv');
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: jest.fn(),
    });

    let downloadedFilename = '';
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadedFilename = this.download;
      });

    reportsApi.downloadReport.mockReturnValue(
      of(
        new HttpResponse({
          body: new Blob(['Court,Amount\r\nOxford,25.00\r\n'], {
            type: 'text/csv',
          }),
        }),
      ),
    );

    const downloadButton = [
      ...fixture.nativeElement.querySelectorAll('button'),
    ].find((button: HTMLButtonElement) =>
      button.textContent?.includes('Download CSV'),
    ) as HTMLButtonElement;

    downloadButton.click();
    fixture.detectChanges();

    expect(reportsApi.downloadReport).toHaveBeenCalledWith(
      { jobId },
      'response',
      false,
      { httpHeaderAccept: 'text/csv', transferCache: false },
    );
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(downloadedFilename).toBe(`fees_report-${jobId}.csv`);
    expect(fixture.nativeElement.textContent).toContain('Report downloaded.');

    click.mockRestore();
  });

  it('closes the preview without downloading', () => {
    http
      .expectOne(`/reports/jobs/${jobId}/preview`)
      .flush('Fees Report\r\nCourt,Amount\r\nOxford,25.00\r\n');
    fixture.detectChanges();

    const close = jest.spyOn(window, 'close').mockImplementation();

    const closeButton = [
      ...fixture.nativeElement.querySelectorAll('button'),
    ].find((button: HTMLButtonElement) =>
      button.textContent?.includes('Close preview'),
    ) as HTMLButtonElement;

    closeButton.click();

    expect(close).toHaveBeenCalledTimes(1);
    expect(reportsApi.downloadReport).not.toHaveBeenCalled();

    close.mockRestore();
  });

  it('shows an error when the preview cannot be loaded', () => {
    http
      .expectOne(`/reports/jobs/${jobId}/preview`)
      .flush('Not found', { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain(
      'Unable to load report preview. Try again.',
    );
    expect(page.querySelector('table')).toBeNull();
    expect(page.textContent).not.toContain('Download CSV');
    expect(reportsApi.downloadReport).not.toHaveBeenCalled();
  });

  it('shows the selected report without downloading it', () => {
    const request = http.expectOne(`/reports/jobs/${jobId}/preview`);
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Accept')).toBe('text/csv');
    expect(reportsApi.getRecentReports).not.toHaveBeenCalled();

    request.flush('Fees Report\r\nCourt,Amount\r\nOxford,25.00\r\n');
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Fees');
    expect(page.textContent).toContain('4 Dec 2026 at 12:30');
    expect(page.querySelector('th')?.textContent).toContain('Court');
    expect(page.querySelector('td')?.textContent).toContain('Oxford');
    expect(reportsApi.downloadReport).not.toHaveBeenCalled();
  });
});
