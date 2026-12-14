import {
  HttpErrorResponse,
  HttpResponse,
  provideHttpClient,
} from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { EMPTY, Observable, Subject, from, of, throwError } from 'rxjs';

import { ApplicationsListBulkUpload } from '@components/applications-list-detail/applications-list-bulk-upload/applications-list-bulk-upload.component';
import { ApplicationsListBulkUploadState } from '@components/applications-list-detail/applications-list-bulk-upload/util/applications-list-bulk-upload.state';
import { parseUploadCsv } from '@components/applications-list-detail/applications-list-bulk-upload/util/bulk-upload-csv';
import { ConfirmationDialogComponent } from '@components/confirmation-dialog/confirmation-dialog.component';
import {
  ApplicationListEntriesApi,
  JobAcknowledgement,
  JobStatus,
  JobType,
  ReportsApi,
} from '@openapi';
import {
  JobPollingFacade,
  PolledJobStatus,
} from '@services/jobs/job-polling.facade';

describe('ApplicationsListBulkUpload', () => {
  let component: ApplicationsListBulkUpload;
  let fixture: ComponentFixture<ApplicationsListBulkUpload>;

  const mockActivatedRoute = {
    snapshot: {
      paramMap: convertToParamMap({
        id: '73d0276f-42a3-4150-b2fd-d9b2d56b359c',
      }),
      queryParamMap: convertToParamMap({}),
    },
  };

  const blob = new Blob([''], { type: 'text/csv' });
  const file = new File([blob], 'test.csv', { type: 'text/csv' });

  const incorrectBlob = new Blob([''], { type: 'application/pdf' });
  const incorrectFile = new File([incorrectBlob], 'test.pdf', {
    type: 'application/pdf',
  });

  const actionsApiMock = {
    bulkUploadApplicationListEntries: jest.fn(),
  };

  const jobPollingFacadeMock = {
    watchJob: jest.fn(),
  };

  const reportsApiMock = {
    downloadReport: jest.fn(),
  };

  const terminalJob = (
    overrides: Partial<PolledJobStatus>,
  ): PolledJobStatus => ({
    id: 'job-1',
    rawStatus: 'SUCCEEDED',
    state: 'succeeded',
    isTerminal: true,
    createdCount: 3,
    errorCount: null,
    totalCount: 3,
    message: null,
    raw: {},
    ...overrides,
  });

  const startBulkUploadPolling = (jobId = 'job-1'): void => {
    (
      component as unknown as {
        startBulkUploadPolling(jobId: string): void;
      }
    ).startBulkUploadPolling(jobId);
  };

  type BulkUploadSignalStateAccessor = {
    bulkUploadSignalState: {
      patch: (p: Partial<ApplicationsListBulkUploadState>) => void;
    };
  };

  const getState = (comp: ApplicationsListBulkUpload) => comp.vm();
  const patchState = (
    comp: ApplicationsListBulkUpload,
    patch: Partial<ApplicationsListBulkUploadState>,
  ): void => {
    (
      comp as unknown as BulkUploadSignalStateAccessor
    ).bulkUploadSignalState.patch(patch);
  };

  const flushSignalEffects = async (
    testFixture: ComponentFixture<ApplicationsListBulkUpload>,
  ): Promise<void> => {
    testFixture.detectChanges();
    await Promise.resolve();
    await Promise.resolve();
    testFixture.detectChanges();
  };

  beforeEach(async () => {
    jobPollingFacadeMock.watchJob.mockReturnValue(EMPTY);

    await TestBed.configureTestingModule({
      imports: [ApplicationsListBulkUpload],
      providers: [
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: ApplicationListEntriesApi, useValue: actionsApiMock },
        { provide: ReportsApi, useValue: reportsApiMock },
        { provide: JobPollingFacade, useValue: jobPollingFacadeMock },
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ApplicationsListBulkUpload);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('onExportErrorFilesClick', () => {
    it('shows an error when there is no failed upload job to export', () => {
      component.onExportErrorFilesClick();

      expect(reportsApiMock.downloadReport).not.toHaveBeenCalled();
      expect(getState(component).errorSummary).toEqual([
        {
          text: 'Unable to export file. If you believe this was in error, please contact support.',
        },
      ]);
    });

    it('passes the downloaded CSV response to the save helper', () => {
      const response = new HttpResponse({
        body: new Blob(['error'], { type: 'text/csv' }),
      });
      reportsApiMock.downloadReport.mockReturnValue(of(response));
      (component as unknown as { jobId: string }).jobId = 'job-1';
      const saveCsvSpy = jest
        .spyOn(
          component as unknown as {
            saveCsv: (value: HttpResponse<Blob>) => void;
          },
          'saveCsv',
        )
        .mockImplementation(() => {});

      component.onExportErrorFilesClick();

      expect(reportsApiMock.downloadReport).toHaveBeenCalledWith(
        { jobId: 'job-1' },
        'response',
        false,
        { httpHeaderAccept: 'text/csv', transferCache: false },
      );
      expect(saveCsvSpy).toHaveBeenCalledWith(response);
    });

    it('keeps export disabled until the report request completes', () => {
      const response = new Subject<HttpResponse<Blob>>();
      reportsApiMock.downloadReport.mockReturnValue(response);
      (component as unknown as { jobId: string }).jobId = 'job-1';
      jest
        .spyOn(
          component as unknown as {
            saveCsv: (response: HttpResponse<Blob>) => void;
          },
          'saveCsv',
        )
        .mockImplementation(() => {});

      component.onExportErrorFilesClick();

      expect(component.disableExportErrButton()).toBe(true);

      response.next(new HttpResponse({ body: new Blob(['error']) }));
      response.complete();

      expect(component.disableExportErrButton()).toBe(false);
    });

    it('adds the API error to the error summary', () => {
      reportsApiMock.downloadReport.mockReturnValue(
        throwError(() => new Error('Export failed')),
      );
      (component as unknown as { jobId: string }).jobId = 'job-1';

      component.onExportErrorFilesClick();

      expect(getState(component).errorSummary).toEqual([
        { text: 'Request failed' },
      ]);
      expect(component.submitAttempt()).toBe(1);
    });
  });

  describe('saveCsv', () => {
    it('downloads a CSV response with the bulk-upload error filename', () => {
      const originalCreate = Object.getOwnPropertyDescriptor(
        URL,
        'createObjectURL',
      );
      const originalRevoke = Object.getOwnPropertyDescriptor(
        URL,
        'revokeObjectURL',
      );
      const createObjectURL = jest.fn().mockReturnValue('blob:csv');
      const revokeObjectURL = jest.fn();
      let downloadedName = '';
      const click = jest
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(function (this: HTMLAnchorElement) {
          downloadedName = this.download;
        });
      jest.useFakeTimers();
      try {
        Object.defineProperty(URL, 'createObjectURL', {
          configurable: true,
          value: createObjectURL,
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
          configurable: true,
          value: revokeObjectURL,
        });
        const saveCsv = (
          component as unknown as {
            saveCsv: (response: HttpResponse<Blob>) => void;
          }
        ).saveCsv;
        saveCsv.call(
          component,
          new HttpResponse({ body: new Blob(['error'], { type: 'text/csv' }) }),
        );
        expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
        expect(click).toHaveBeenCalledTimes(1);
        expect(downloadedName).toMatch(
          /^bulk-upload-export-error-csv-.+\.csv$/,
        );
        expect(revokeObjectURL).not.toHaveBeenCalled();
        jest.runOnlyPendingTimers();
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:csv');
      } finally {
        jest.clearAllTimers();
        jest.useRealTimers();
        click.mockRestore();
        if (originalCreate) {
          Object.defineProperty(URL, 'createObjectURL', originalCreate);
        } else {
          Reflect.deleteProperty(URL, 'createObjectURL');
        }
        if (originalRevoke) {
          Object.defineProperty(URL, 'revokeObjectURL', originalRevoke);
        } else {
          Reflect.deleteProperty(URL, 'revokeObjectURL');
        }
      }
    });

    it('adds an error when the response has no body', () => {
      const saveCsv = (
        component as unknown as {
          saveCsv: (response: HttpResponse<Blob>) => void;
        }
      ).saveCsv;

      saveCsv.call(component, new HttpResponse<Blob>({ body: null }));

      expect(getState(component).errorSummary).toEqual([
        { text: 'Failed to export CSV. Please try again later' },
      ]);
    });
  });

  describe('errorColumnReadable', () => {
    const errorColumnReadable = (column: string | null | undefined): string =>
      (
        component as unknown as {
          errorColumnReadable: (value: string | null | undefined) => string;
        }
      ).errorColumnReadable(column);

    it.each([
      ['name', 'Name'],
      ['addressLine1', 'Address line 1'],
      [
        'RESP_NAME_ORG/RESP_FORENAME1/RESP_SURNAME/RESP_FIRST_NAME/RESP_LAST_NAME',
        'Respondent names',
      ],
      ['unknownColumn', 'unknownColumn'],
      [null, '—'],
      [undefined, '—'],
    ])('returns the readable value for %p', (column, expected) => {
      expect(errorColumnReadable(column)).toBe(expected);
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('navigation warning', () => {
    it('allows leaving before an upload starts', () => {
      expect(component.canLeave()).toBe(true);
    });

    it.each([false, true])(
      'respects the confirmation while an upload is in progress: %s',
      (leave) => {
        patchState(component, { isUploadInProgress: true });
        fixture.detectChanges();
        const dialog = fixture.debugElement.query(
          By.directive(ConfirmationDialogComponent),
        ).componentInstance as ConfirmationDialogComponent;
        jest.spyOn(dialog, 'confirm').mockReturnValue(of(leave));
        const decision = jest.fn();

        (component.canLeave() as Observable<boolean>).subscribe(decision);

        expect(decision).toHaveBeenCalledWith(leave);
      },
    );

    it('warns before leaving while an upload job ID remains pending', () => {
      component.pendingJobId.set('job-1');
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

    it('warns on unload only while an upload is in progress', () => {
      const unload = (): boolean =>
        window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

      expect(unload()).toBe(true);
      patchState(component, { isUploadInProgress: true });
      fixture.detectChanges();
      expect(unload()).toBe(false);
      patchState(component, { isUploadInProgress: false });
      fixture.detectChanges();
      expect(unload()).toBe(true);
    });
  });

  describe('onFileSelected', () => {
    it('associates a visually hidden filename with the file input', async () => {
      const input: HTMLInputElement =
        fixture.nativeElement.querySelector('#file-upload-1');

      const description: HTMLElement = fixture.nativeElement.querySelector(
        '#file-upload-1-selection',
      );
      expect(input.getAttribute('aria-describedby')).toBe(description.id);
      expect(description.classList.contains('govuk-visually-hidden')).toBe(
        true,
      );
      expect(description.hasAttribute('aria-hidden')).toBe(true);
      Object.defineProperty(input, 'files', {
        configurable: true,
        value: [file],
      });
      input.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      fixture.detectChanges();
      expect(component.selectedFileName()).toBe('test.csv');
      expect(description.textContent?.trim()).toBe('Selected file: test.csv');
    });

    it('updates the selected file when a different file is selected', async () => {
      const replacement = new File(['new'], 'replacement.csv', {
        type: 'text/csv',
      });

      await component.onFileSelected({
        target: { files: [file] },
      } as unknown as Event);
      await component.onFileSelected({
        target: { files: [replacement] },
      } as unknown as Event);
      fixture.detectChanges();

      expect(getState(component).file).toBe(replacement);
      expect(component.selectedFileName()).toBe('replacement.csv');
    });

    it('keeps the previous selection when no replacement file is provided', async () => {
      await component.onFileSelected({
        target: { files: [file] },
      } as unknown as Event);
      await component.onFileSelected({
        target: { files: [] },
      } as unknown as Event);
      fixture.detectChanges();

      expect(getState(component).file).toBe(file);
      expect(getState(component).isValidCSV).toBe(true);
    });

    it('sets the selected file and validCSV to true', async () => {
      const event = {
        target: {
          files: [file],
        },
      } as unknown as Event;

      await component.onFileSelected(event);

      expect(getState(component).file).toBe(file);
      expect(getState(component).isValidCSV).toBe(true);
    });

    it('shows an invalid selection while retaining the previous file', async () => {
      const event = {
        target: {
          files: [incorrectFile],
        },
      } as unknown as Event;

      await component.onFileSelected({
        target: { files: [file] },
      } as unknown as Event);
      await component.onFileSelected(event);
      fixture.detectChanges();

      expect(getState(component).file).toBe(file);
      expect(getState(component).isValidCSV).toBe(false);
      expect(component.selectedFileName()).toBe('test.pdf');
      component.onSubmit();
      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).not.toHaveBeenCalled();
    });
  });

  describe('onSubmit', () => {
    it('blocks another upload while an existing job is being polled', async () => {
      startBulkUploadPolling();
      await component.onFileSelected({
        target: { files: [file] },
      } as unknown as Event);
      await flushSignalEffects(fixture);

      expect(component.vm().isUploadInProgress).toBe(false);
      expect(component.replacementFileSelected()).toBe(false);
      expect(
        fixture.debugElement.query(By.css('button[type="submit"]'))
          .nativeElement.disabled,
      ).toBe(true);

      component.onSubmit();
      await flushSignalEffects(fixture);

      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).not.toHaveBeenCalled();
      expect(component.pendingJobId()).toBe('job-1');
      expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledTimes(1);
    });

    it('calls the upload API and starts polling when the job is accepted', async () => {
      const ack: JobAcknowledgement = {
        id: 'job-1',
        status: JobStatus.RECEIVED,
        type: JobType.BULK_UPLOAD_ENTRIES,
      };

      actionsApiMock.bulkUploadApplicationListEntries.mockReturnValue(
        from(
          Promise.resolve(
            new HttpResponse<JobAcknowledgement>({
              status: 202,
              body: ack,
            }),
          ),
        ),
      );

      patchState(component, { listId: 'list-123' });
      patchState(component, {
        file: new File(['csv-content'], 'test.csv', { type: 'text/csv' }),
      });

      component.onSubmit();
      await flushSignalEffects(fixture);

      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).toHaveBeenCalledWith(
        { listId: 'list-123', file: getState(component).file },
        'response',
        false,
        { transferCache: false },
      );
      expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledWith('job-1');
      expect(getState(component).jobAcknowledgement).toBe(ack);
      expect(getState(component).isUploadInProgress).toBe(true);
      expect(getState(component).bulkUploadFeedback).toMatchObject({
        kind: 'progress',
        heading: 'Upload in progress',
      });
    });

    it('sets error status and errorSummary when the API errors', async () => {
      const httpErr = new HttpErrorResponse({
        error: 'Bad',
        status: 500,
        statusText: 'Server error',
        url: '/api/upload',
      });

      actionsApiMock.bulkUploadApplicationListEntries.mockReturnValue(
        throwError(() => httpErr),
      );

      patchState(component, { listId: 'list-123' });
      patchState(component, {
        file: new File(['csv-content'], 'test.csv', { type: 'text/csv' }),
      });

      component.onSubmit();
      await flushSignalEffects(fixture);

      expect(getState(component).fileUploadStatus).toBe('error');
      expect(getState(component).errorSummary[0].text).toContain(
        httpErr.message,
      );
      expect(getState(component).isUploadInProgress).toBe(false);
    });

    it('displays the entry-limit rejection without polling or success navigation', async () => {
      const detail =
        'Uploaded file must contain no more than 1,050 application entries. Split the entries into smaller files and try again.';
      const navigateSpy = jest.spyOn(TestBed.inject(Router), 'navigate');
      actionsApiMock.bulkUploadApplicationListEntries.mockReturnValue(
        throwError(
          () => new HttpErrorResponse({ status: 413, error: { detail } }),
        ),
      );
      patchState(component, {
        listId: 'list-123',
        file: new File(['csv-content'], 'test.csv', { type: 'text/csv' }),
      });

      component.onSubmit();
      await flushSignalEffects(fixture);

      expect(getState(component).errorSummary).toEqual([{ text: detail }]);
      expect(fixture.nativeElement.textContent).toContain(detail);
      expect(getState(component).isUploadInProgress).toBe(false);
      expect(jobPollingFacadeMock.watchJob).not.toHaveBeenCalled();
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('shows an inline error when the upload request is not accepted', async () => {
      const ack: JobAcknowledgement = {
        id: 'job-1',
        status: JobStatus.RECEIVED,
        type: JobType.BULK_UPLOAD_ENTRIES,
      };

      actionsApiMock.bulkUploadApplicationListEntries.mockReturnValue(
        from(
          Promise.resolve(
            new HttpResponse<JobAcknowledgement>({
              status: 200,
              body: ack,
            }),
          ),
        ),
      );

      patchState(component, { listId: 'list-123' });
      patchState(component, {
        file: new File(['csv-content'], 'test.csv', { type: 'text/csv' }),
      });

      component.onSubmit();
      await flushSignalEffects(fixture);

      expect(getState(component).fileUploadStatus).toBe('error');
      expect(getState(component).errorSummary).toEqual([
        { text: 'Unable to start bulk upload. Please try again.' },
      ]);
      expect(getState(component).isUploadInProgress).toBe(false);
    });

    it('keeps isUploadInProgress true while the request is still in flight', async () => {
      const subj = new Subject<HttpResponse<JobAcknowledgement>>();

      actionsApiMock.bulkUploadApplicationListEntries.mockReturnValue(
        subj.asObservable(),
      );

      patchState(component, { listId: 'list-123' });
      patchState(component, {
        file: new File(['csv-content'], 'test.csv', { type: 'text/csv' }),
      });

      component.onSubmit();
      await flushSignalEffects(fixture);

      expect(getState(component).isUploadInProgress).toBe(true);
    });
  });

  describe('bulk upload polling', () => {
    it('shows live progress content while the upload is being polled', async () => {
      jobPollingFacadeMock.watchJob.mockReturnValue(EMPTY);

      startBulkUploadPolling();
      await flushSignalEffects(fixture);

      expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledWith('job-1');
      const progress = fixture.debugElement.query(
        By.css('app-async-job-progress'),
      );
      expect(progress).toBeTruthy();
      expect(progress.nativeElement.textContent).toContain(
        'Upload in progress',
      );
    });

    it.each([1940.5, 0, undefined])(
      'passes the total %s when the upload succeeds',
      async (totalFeeValue) => {
        const navigateSpy = jest
          .spyOn(TestBed.inject(Router), 'navigate')
          .mockImplementation(() => {
            expect(getState(component).isUploadInProgress).toBe(false);
            return Promise.resolve(true);
          });

        jobPollingFacadeMock.watchJob.mockReturnValue(
          of(terminalJob({ raw: { totalFeeValue } })),
        );

        startBulkUploadPolling();
        await flushSignalEffects(fixture);

        const banner = fixture.debugElement.query(By.css('app-success-banner'));
        expect(banner).toBeNull();
        expect(navigateSpy).toHaveBeenCalledWith(['../'], {
          relativeTo: TestBed.inject(ActivatedRoute),
          queryParams: { bulkUploadSuccess: 'true' },
          state: {
            msg: '3 applications imported successfully.',
            jobId: 'job-1',
            totalFeeValue,
          },
        });
        expect(getState(component).uploadSuccessful).toBe(true);
        expect(getState(component).bulkUploadFeedback).toBeUndefined();
      },
    );

    it.each<[number | null, string]>([
      [1, '1 application imported successfully.'],
      [12, '12 applications imported successfully.'],
      [0, '0 applications imported successfully.'],
      [null, 'All records were uploaded successfully.'],
    ])('uses count %s in the success message', async (createdCount, msg) => {
      const navigateSpy = jest.spyOn(TestBed.inject(Router), 'navigate');
      jobPollingFacadeMock.watchJob.mockReturnValue(
        of(terminalJob({ createdCount })),
      );

      startBulkUploadPolling();
      await flushSignalEffects(fixture);

      expect(navigateSpy).toHaveBeenCalledWith(['../'], {
        relativeTo: TestBed.inject(ActivatedRoute),
        queryParams: { bulkUploadSuccess: 'true' },
        state: { msg, jobId: 'job-1', totalFeeValue: undefined },
      });
    });

    it.each<[string, PolledJobStatus['state'], string, string]>([
      [
        'FAILED',
        'failed',
        'Bulk upload failed',
        'The uploaded file could not be processed.',
      ],
    ])(
      'shows an error summary for %s',
      async (rawStatus, state, heading, message) => {
        const navigateSpy = jest.spyOn(TestBed.inject(Router), 'navigate');
        jobPollingFacadeMock.watchJob.mockReturnValue(
          of(
            terminalJob({
              rawStatus,
              state,
              createdCount: null,
              errorCount: null,
              totalCount: null,
              message,
            }),
          ),
        );

        startBulkUploadPolling();
        await flushSignalEffects(fixture);

        const summary = fixture.debugElement.query(
          By.css('.govuk-error-summary'),
        );
        expect(summary).toBeTruthy();
        expect(summary.nativeElement.textContent).toContain(heading);
        expect(summary.nativeElement.textContent).toContain(message);
        expect(getState(component).uploadSuccessful).toBe(false);
        expect(navigateSpy).not.toHaveBeenCalled();
      },
    );

    it.each([null, 'UNRECOGNISED_HEADER'])(
      'renders a compact header-only table and optional rejected value: %s',
      async (rejectedValue) => {
        jobPollingFacadeMock.watchJob.mockReturnValue(
          of(
            terminalJob({
              state: 'failed',
              rawStatus: 'FAILED',
              message: JSON.stringify([
                {
                  errorType: 'HEADER_ERROR',
                  rowNumber: -1,
                  location: 'APPLICANT_CODE',
                  message: 'Check this header',
                  rejectedValue,
                },
              ]),
            }),
          ),
        );
        startBulkUploadPolling();
        await flushSignalEffects(fixture);
        const element: HTMLElement = fixture.nativeElement;
        const headers = Array.from(
          element.querySelectorAll('#error-table thead th'),
        ).map((header) => header.textContent?.trim());
        expect(headers).toEqual(
          rejectedValue
            ? ['CSV row', 'Field', 'Error', 'Rejected value']
            : ['CSV row', 'Field', 'Error'],
        );
        expect(element.querySelector('#error-table')?.textContent).toContain(
          'Header errors cannot be corrected on this page.',
        );
        expect(
          element.querySelector('#upload-error-heading')?.textContent,
        ).toContain('No applications were uploaded');
        expect(element.querySelector('#error-table')?.textContent).toContain(
          'Errors found in this upload',
        );
        expect(
          element.querySelector('#error-table')?.textContent,
        ).not.toContain('Edit record');
        component.onSortChange({ key: 'name', direction: 'desc' });
        expect(component.fallbackSort().key).toBe('');
      },
    );

    it('uses readable field labels for CSV structure and applicant errors', async () => {
      jobPollingFacadeMock.watchJob.mockReturnValue(
        of(
          terminalJob({
            state: 'failed',
            rawStatus: 'FAILED',
            message: JSON.stringify([
              {
                errorType: 'HEADER_ERROR',
                rowNumber: -1,
                location: 'BULK_UPLOAD_ROW',
                message: 'Check the column count',
              },
              {
                errorType: 'DATA_ERROR',
                rowNumber: 2,
                location: 'standardApplicantCode',
                message: 'Check the applicant code',
              },
            ]),
          }),
        ),
      );
      startBulkUploadPolling();
      await flushSignalEffects(fixture);
      const element: HTMLElement = fixture.nativeElement;
      const table = element.querySelector('.upload-errors-table--fallback')!;
      expect(table.textContent).toContain('CSV structure');
      expect(table.textContent).toContain('Applicant code');
      expect(table.textContent).not.toContain('BULK_UPLOAD_ROW');
      expect(table.textContent).not.toContain('Standard applicant code');
    });

    it.each([-1, null])(
      'maps structured backend errors with header row %s and renders the export action',
      async (headerRowNumber) => {
        const onExportErrorFilesClick = jest.spyOn(
          component,
          'onExportErrorFilesClick',
        );
        const errorMessage = JSON.stringify([
          {
            errorType: 'DATA_ERROR',
            rowNumber: 4,
            location: ' applicantName ',
            message: ' Invalid value ',
            code: ' Jane Doe ',
            addressLine1: ' 1 High Street ',
            rejectedValue: ' ??? ',
          },
          {
            errorType: 'HEADER_ERROR',
            rowNumber: headerRowNumber,
            location: null,
            message: '',
            code: null,
            addressLine1: '   ',
            rejectedValue: null,
          },
        ]);

        jobPollingFacadeMock.watchJob.mockReturnValue(
          of(
            terminalJob({
              rawStatus: 'FAILED',
              state: 'failed',
              createdCount: null,
              errorCount: null,
              totalCount: null,
              message: errorMessage,
            }),
          ),
        );

        startBulkUploadPolling();
        await flushSignalEffects(fixture);

        expect(component.headerErrorsOnly()).toBe(false);
        expect(
          component.paginatedErrorRows().map((row) => row['rowNumber']),
        ).toEqual(['Header', 4]);
        component.onSortChange({ key: 'rowNumber', direction: 'desc' });
        expect(
          component.paginatedErrorRows().map((row) => row['rowNumber']),
        ).toEqual(['Header', 4]);
        expect(
          component.fallbackColumns().map((column) => column.header),
        ).toEqual(['CSV row', 'Field', 'Error', 'Rejected value']);
        expect(component.errorRows()).toEqual([
          {
            errorType: 'Data error',
            rowNumber: 4,
            location: 'applicantName',
            message: 'Invalid value',
            name: 'Jane Doe',
            addressLine1: '1 High Street',
            rejectedValue: '???',
          },
          {
            errorType: 'Header error',
            rowNumber: 'Header',
            location: '—',
            message: '—',
            name: '—',
            addressLine1: '—',
            rejectedValue: '—',
          },
        ]);
        expect(
          fixture.debugElement.query(By.css('app-sortable-table')),
        ).toBeTruthy();

        const exportButton = fixture.debugElement.query(
          By.css('button.govuk-button__export'),
        );
        expect(exportButton.nativeElement.textContent).toContain(
          'Export the file with errors shown',
        );

        exportButton.nativeElement.click();
        expect(onExportErrorFilesClick).toHaveBeenCalledTimes(1);
      },
    );

    it.each([
      [
        'null',
        null,
        'The bulk upload could not be completed. Contact support for more guidance',
      ],
      [
        'blank',
        '   ',
        'The bulk upload could not be completed. Contact support for more guidance',
      ],
      ['malformed JSON', '{not-json', '{not-json'],
      [
        'a JSON object',
        JSON.stringify({ errorType: 'DATA_ERROR' }),
        JSON.stringify({ errorType: 'DATA_ERROR' }),
      ],
    ])(
      'clears rows for %s backend errors and sets the expected feedback message',
      async (_label, message, expectedBody) => {
        component.errorRows.set([{ message: 'stale row' }]);
        jobPollingFacadeMock.watchJob.mockReturnValue(
          of(
            terminalJob({
              rawStatus: 'FAILED',
              state: 'failed',
              createdCount: null,
              errorCount: null,
              totalCount: null,
              message,
            }),
          ),
        );

        startBulkUploadPolling();
        await flushSignalEffects(fixture);

        expect(component.errorRows()).toEqual([]);
        expect(getState(component).bulkUploadFeedback).toMatchObject({
          kind: 'error',
          body: expectedBody,
        });
        expect(
          fixture.debugElement.query(By.css('app-sortable-table')),
        ).toBeNull();
      },
    );

    it('clears existing error rows when a new upload is submitted', () => {
      component.errorRows.set([{ message: 'stale row' }]);

      component.onSubmit();

      expect(component.errorRows()).toEqual([]);
    });

    it('sorts all error rows before selecting the current page', () => {
      component.errorRows.set([
        { location: 'Zulu' },
        { location: 'Charlie' },
        { location: 'Echo' },
        { location: 'Foxtrot' },
        { location: 'Golf' },
        { location: 'Alpha' },
      ]);

      component.onSortChange({ key: 'location', direction: 'asc' });

      expect(
        component.paginatedErrorRows().map((row) => row['location']),
      ).toEqual(['Alpha', 'Charlie', 'Echo', 'Foxtrot', 'Golf', 'Zulu']);
      expect(component.vm().currentPage).toBe(0);
    });

    it('shows an inline error summary when polling fails', async () => {
      jobPollingFacadeMock.watchJob.mockReturnValue(
        throwError(() => new Error('boom')),
      );

      startBulkUploadPolling();
      await flushSignalEffects(fixture);

      const summary = fixture.debugElement.query(
        By.css('.govuk-error-summary'),
      );
      expect(summary).toBeTruthy();
      expect(summary.nativeElement.textContent).toContain(
        'Unable to load upload status',
      );
      expect(summary.nativeElement.textContent).toContain(
        'Please try again later.',
      );
    });

    it.each([
      [401, 'You need to sign in to check the bulk upload status.'],
      [403, 'You do not have permission to check the bulk upload status.'],
    ])(
      'shows the authorization message when polling returns HTTP %i',
      async (status, message) => {
        jobPollingFacadeMock.watchJob.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status })),
        );

        startBulkUploadPolling();
        await flushSignalEffects(fixture);

        const summary = fixture.debugElement.query(
          By.css('.govuk-error-summary'),
        );
        expect(summary.nativeElement.textContent).toContain(message);
        expect(component.pendingJobId()).toBe('job-1');
        expect(
          fixture.debugElement.query(By.css('button[type="submit"]'))
            .nativeElement.disabled,
        ).toBe(true);
      },
    );

    it('checks the existing job again without submitting the file after an unknown outcome', async () => {
      jobPollingFacadeMock.watchJob
        .mockReturnValueOnce(
          of(
            terminalJob({
              rawStatus: 'UNKNOWN',
              state: 'unknown',
              message: 'Status unknown',
            }),
          ),
        )
        .mockReturnValueOnce(
          of(
            terminalJob({
              rawStatus: 'FAILED',
              state: 'failed',
              message: 'Upload failed',
            }),
          ),
        );

      startBulkUploadPolling();
      await flushSignalEffects(fixture);

      expect(component.pendingJobId()).toBe('job-1');
      expect(
        fixture.debugElement.query(By.css('button[type="submit"]'))
          .nativeElement.disabled,
      ).toBe(true);

      component.onSubmit();
      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).not.toHaveBeenCalled();

      const retry = fixture.debugElement.query(
        By.css('a[href="#retry-upload-status"]'),
      );
      expect(retry).toBeTruthy();
      retry.nativeElement.click();
      await flushSignalEffects(fixture);

      expect(jobPollingFacadeMock.watchJob).toHaveBeenCalledTimes(2);
      expect(jobPollingFacadeMock.watchJob).toHaveBeenLastCalledWith('job-1');
      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).not.toHaveBeenCalled();
      expect(component.pendingJobId()).toBeNull();
    });

    it('keeps the unknown status visible and blocks replacement uploads until the outcome is known', async () => {
      const replacementFile = new File(['replacement'], 'replacement.csv', {
        type: 'text/csv',
      });
      const uploadResponse = new Subject<HttpResponse<JobAcknowledgement>>();
      actionsApiMock.bulkUploadApplicationListEntries.mockReturnValue(
        uploadResponse.asObservable(),
      );
      jobPollingFacadeMock.watchJob.mockReturnValue(
        of(
          terminalJob({
            rawStatus: 'UNKNOWN',
            state: 'unknown',
            message: 'Status unknown',
          }),
        ),
      );
      patchState(component, { listId: 'list-123', file, isValidCSV: true });

      startBulkUploadPolling();
      await flushSignalEffects(fixture);
      patchState(component, {
        fileUploadStatus: 'error',
        errorSummary: [{ text: 'Previous upload error' }],
      });

      await component.onFileSelected({
        target: { files: [replacementFile] },
      } as unknown as Event);
      await flushSignalEffects(fixture);

      expect(component.pendingJobId()).toBe('job-1');
      expect(component.vm().errorSummary).toEqual([
        { text: 'Previous upload error' },
      ]);
      expect(component.vm().bulkUploadFeedback).toMatchObject({
        kind: 'error',
        body: 'Status unknown',
      });
      expect(
        fixture.debugElement.query(By.css('a[href="#retry-upload-status"]')),
      ).toBeTruthy();
      const uploadButton = fixture.debugElement.query(
        By.css('button[type="submit"]'),
      ).nativeElement as HTMLButtonElement;
      expect(uploadButton.disabled).toBe(true);
      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).not.toHaveBeenCalled();

      uploadButton.click();
      await flushSignalEffects(fixture);

      expect(component.pendingJobId()).toBe('job-1');
      expect(component.vm().file).toBe(file);
      expect(component.vm().bulkUploadFeedback).toMatchObject({
        body: 'Status unknown',
      });
      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).not.toHaveBeenCalled();
    });
  });
  describe('on-screen correction journey', () => {
    const source =
      'APPLICANT_CODE|APPLICATION_CODE|EXTRA\n0001|BAD|keep\n0002|GOOD|unchanged';
    const validationErrors = [
      {
        rowNumber: 2,
        location: 'applicationCode',
        message: 'Check the code',
        errorType: 'DATA_ERROR' as const,
      },
    ];

    const prepareCorrection = (): void => {
      component.selectedFileName.set('test.csv');
      component.corrections.reset(parseUploadCsv(source));
      component.corrections.setErrors(validationErrors);
      patchState(component, { file, isValidCSV: true });
      fixture.detectChanges();
    };

    it('preserves the native file input and its selection across editing and saving', () => {
      prepareCorrection();
      const element: HTMLElement = fixture.nativeElement;
      const input =
        element.querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(input, 'files', {
        configurable: true,
        value: [file],
      });
      patchState(component, {
        bulkUploadFeedback: {
          kind: 'error',
          heading: 'Bulk upload failed',
          body: 'Check the record',
        },
      });
      fixture.detectChanges();
      component.editRecord(2);
      fixture.detectChanges();
      expect(
        element.querySelector<HTMLElement>('#bulk-upload-review')?.hidden,
      ).toBe(true);
      expect(element.querySelector('input[type="file"]')).toBe(input);
      // Only the editor summary remains, avoiding duplicate description IDs.
      expect(element.querySelectorAll('#error-summary-body')).toHaveLength(1);
      component.saveRecord(new Map([[1, 'FIXED']]));
      fixture.detectChanges();
      expect(
        element.querySelector<HTMLElement>('#bulk-upload-review')?.hidden,
      ).toBe(false);
      expect(element.querySelector('input[type="file"]')).toBe(input);
      expect(input.files?.[0]).toBe(file);
    });

    it('enables corrected downloads only for saved changes, including after revalidation', () => {
      prepareCorrection();
      const element: HTMLElement = fixture.nativeElement;
      const download = () =>
        Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(
          (button) => button.textContent?.trim() === 'Download edited CSV',
        )!;
      const createFile = jest
        .spyOn(component.corrections, 'file')
        .mockReturnValue(null);
      expect(download().disabled).toBe(true);
      component.downloadCorrectedFile();
      expect(createFile).not.toHaveBeenCalled();
      component.corrections.save(2, new Map([[1, 'FIXED']]));
      fixture.detectChanges();
      expect(download().disabled).toBe(false);
      component.downloadCorrectedFile();
      expect(createFile).toHaveBeenCalledTimes(1);
      component.corrections.setErrors(validationErrors);
      fixture.detectChanges();
      expect(component.corrections.hasChangesSinceValidation()).toBe(false);
      expect(download().disabled).toBe(false);
      component.corrections.save(2, new Map([[1, 'BAD']]));
      fixture.detectChanges();
      expect(download().disabled).toBe(true);
      createFile.mockRestore();
    });

    it('renders a shared sortable table with singular record wording and non-sortable errors/actions', () => {
      prepareCorrection();
      const element: HTMLElement = fixture.nativeElement;
      expect(element.querySelector('#error-table')?.textContent).toMatch(
        /1\s+record\./,
      );
      expect(
        element.querySelector('#error-table app-sortable-table'),
      ).not.toBeNull();
      const headers = Array.from(
        element.querySelectorAll('#error-table thead th'),
      );
      expect(headers[0].getAttribute('aria-sort')).toBe('ascending');
      expect(headers[2].querySelector('button')).toBeNull();
      expect(headers[4].querySelector('button')).toBeNull();
      expect(
        element.querySelector('#error-table tbody ul')?.textContent,
      ).toContain('Check the code');
    });

    it('sorts all correction records numerically before pagination and edits the original CSV record', () => {
      const csv =
        'APPLICANT_CODE|APPLICATION_CODE\n' +
        Array.from({ length: 12 }, (_, index) => `CODE${index}|BAD`).join('\n');
      component.corrections.reset(parseUploadCsv(csv));
      component.corrections.setErrors(
        Array.from({ length: 12 }, (_, index) => ({
          ...validationErrors[0],
          rowNumber: index + 2,
        })),
      );
      component.correctionPage.set(1);
      component.onCorrectionSortChange({ key: 'rowNumber', direction: 'desc' });
      expect(component.correctionPage()).toBe(0);
      expect(
        component.correctionRows().map((record) => record.rowNumber),
      ).toEqual([13, 12, 11, 10, 9, 8, 7, 6, 5, 4]);
      component.editRecord(13);
      component.saveRecord(new Map([[1, 'FIXED']]));
      expect(component.corrections.fields(13)[1].value).toBe('FIXED');
      expect(component.corrections.fields(2)[1].value).toBe('BAD');
      fixture.detectChanges();
      expect(
        (fixture.nativeElement as HTMLElement).querySelector('#error-table')
          ?.textContent,
      ).toMatch(/12\s+records\./);
    });

    it('keeps the edited record visible when its changed status moves it to another page', () => {
      const csv =
        'APPLICANT_CODE|APPLICATION_CODE\n' +
        Array.from({ length: 12 }, (_, index) => `CODE${index}|BAD`).join('\n');
      component.corrections.reset(parseUploadCsv(csv));
      component.corrections.setErrors(
        Array.from({ length: 12 }, (_, index) => ({
          ...validationErrors[0],
          rowNumber: index + 2,
        })),
      );
      component.onCorrectionSortChange({ key: 'status', direction: 'asc' });
      component.correctionPage.set(1);
      component.editRecord(13);
      component.saveRecord(new Map([[1, 'FIXED']]));
      expect(component.correctionPage()).toBe(0);
      expect(component.correctionRows()[0].rowNumber).toBe(13);
    });

    it('blocks corrected uploads until every flagged record has a saved amendment', () => {
      prepareCorrection();
      component.corrections.setErrors([
        validationErrors[0],
        { ...validationErrors[0], rowNumber: 3 },
      ]);
      component.corrections.save(2, new Map([[1, 'FIXED']]));
      fixture.detectChanges();
      const element: HTMLElement = fixture.nativeElement;
      const upload = Array.from(element.querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === 'Upload corrected file',
      )!;
      expect(upload.disabled).toBe(true);
      expect(
        element.querySelector('#correction-upload-hint')?.textContent,
      ).toContain('record');
      component.uploadCorrectedFile();
      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).not.toHaveBeenCalled();
      component.corrections.save(3, new Map([[1, 'ALSO_FIXED']]));
      fixture.detectChanges();
      expect(upload.disabled).toBe(false);
      expect(element.querySelector('#correction-upload-hint')).toBeNull();
    });

    it('saves whitespace-free codes from the suggestions fields without requiring typing', async () => {
      const sourceWithWhitespace =
        'APPLICANT_CODE|APPLICATION_CODE|EXTRA\r\n"SA\n01"|" A\tP\r\n01 "|"keep\r\nthis"';
      component.corrections.reset(parseUploadCsv(sourceWithWhitespace));
      component.corrections.setErrors([
        ...validationErrors,
        { ...validationErrors[0], location: 'standardApplicantCode' },
      ]);
      component.editRecord(2);
      fixture.detectChanges();

      const element: HTMLElement = fixture.nativeElement;
      const applicant =
        element.querySelector<HTMLInputElement>('input#csv-field-0');
      const application =
        element.querySelector<HTMLInputElement>('input#csv-field-1');
      expect(applicant?.value).toBe('SA01');
      expect(application?.value).toBe('AP01');
      const whitespaceHint =
        'Spaces, tabs and line breaks are removed when you save.';
      expect(element.querySelector('#csv-field-0-hint')?.textContent).toContain(
        whitespaceHint,
      );
      expect(element.querySelector('#csv-field-1-hint')?.textContent).toContain(
        whitespaceHint,
      );
      expect(component.corrections.hasChanges()).toBe(false);

      element
        .querySelector('app-bulk-upload-correct-record form')!
        .dispatchEvent(new Event('submit', { cancelable: true }));
      expect(component.corrections.canUploadCorrections()).toBe(true);

      const correctedFile = component.corrections.file()!;
      const correctedCsv = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () =>
          reject(
            new Error('Could not read the corrected CSV', {
              cause: reader.error,
            }),
          );
        reader.readAsText(correctedFile);
      });
      expect(correctedCsv).toBe(
        'APPLICANT_CODE|APPLICATION_CODE|EXTRA\r\n"SA01"|"AP01"|"keep\r\nthis"',
      );
    });

    it('opens a focused editor, saves corrections and submits the full corrected dataset', async () => {
      prepareCorrection();
      const corrected = new File(['corrected content'], 'corrected.csv', {
        type: 'text/csv',
      });
      const fileSpy = jest
        .spyOn(component.corrections, 'file')
        .mockReturnValue(corrected);
      actionsApiMock.bulkUploadApplicationListEntries.mockReturnValue(EMPTY);
      component.editRecord(2);
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector('#correct-record-heading')
          .textContent,
      ).toContain('Correct errors in CSV row 2');
      component.saveRecord(new Map([[1, 'FIXED']]));
      await flushSignalEffects(fixture);
      expect(component.editingRow()).toBeNull();
      expect(component.corrections.fields(2)[1].value).toBe('FIXED');
      expect(component.corrections.fields(3)[1].value).toBe('GOOD');
      component.uploadCorrectedFile();
      await flushSignalEffects(fixture);
      expect(fileSpy).toHaveBeenCalled();
      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).toHaveBeenCalledWith(
        { listId: component.vm().listId, file: corrected },
        'response',
        false,
        { transferCache: false },
      );
      fileSpy.mockRestore();
    });

    it('preserves corrections and replaces errors after a subsequent failed job', async () => {
      prepareCorrection();
      component.corrections.save(2, new Map([[1, 'FIXED']]));
      jobPollingFacadeMock.watchJob.mockReturnValue(
        of(
          terminalJob({
            state: 'failed',
            rawStatus: 'FAILED',
            message: JSON.stringify([{ ...validationErrors[0], rowNumber: 3 }]),
          }),
        ),
      );
      startBulkUploadPolling();
      await flushSignalEffects(fixture);
      expect(component.corrections.fields(2)[1].value).toBe('FIXED');
      expect(
        component.corrections.records().map((row) => row.rowNumber),
      ).toEqual([3]);
      expect(component.corrections.hasChangesSinceValidation()).toBe(false);
    });

    it.each([false, true])(
      'handles replacing an edited file without navigation: %s',
      async (replace) => {
        prepareCorrection();
        component.corrections.save(2, new Map([[1, 'FIXED']]));
        fixture.detectChanges();
        const dialog = fixture.debugElement
          .queryAll(By.directive(ConfirmationDialogComponent))
          .map(
            (element) =>
              element.componentInstance as ConfirmationDialogComponent,
          )
          .find((item) => item.idPrefix() === 'replace-upload-file')!;
        expect(dialog.heading()).toBe('Replace the current file?');
        expect(dialog.cancelLabel()).toBe('Keep current corrections');
        expect(dialog.confirmLabel()).toBe('Replace file');
        jest.spyOn(dialog, 'confirm').mockReturnValue(of(replace));
        const replacement = new File([source], 'edited.csv', {
          type: 'text/csv',
        });
        Object.defineProperty(replacement, 'arrayBuffer', {
          value: () => Promise.resolve(new TextEncoder().encode(source).buffer),
        });
        const input = { files: [replacement], value: 'edited.csv' };
        await component.onFileSelected({ target: input } as unknown as Event);
        fixture.detectChanges();
        const upload = (
          fixture.nativeElement as HTMLElement
        ).querySelector<HTMLButtonElement>('button[type="submit"]')!;
        if (replace) {
          expect(component.vm().file).toBe(replacement);
          expect(component.selectedFileName()).toBe('edited.csv');
          expect(component.corrections.errors()).toEqual([]);
          expect(component.corrections.hasChanges()).toBe(false);
          expect(component.replacementNotice()).toBe('');
          expect(upload.disabled).toBe(false);
        } else {
          expect(component.corrections.fields(2)[1].value).toBe('FIXED');
          expect(component.corrections.errors()).toEqual(validationErrors);
          expect(component.vm().file).toBe(file);
          expect(component.selectedFileName()).toBe('test.csv');
          expect(input.value).toBe('');
          expect(component.replacementNotice()).toContain(
            'new file was not selected',
          );
          expect(upload.disabled).toBe(true);
        }
        const ids = Array.from(
          (fixture.nativeElement as HTMLElement).querySelectorAll('[id]'),
        ).map((element) => element.id);
        expect(new Set(ids).size).toBe(ids.length);
      },
    );

    it('preserves corrections and blocks both uploads after an invalid replacement', async () => {
      prepareCorrection();
      component.corrections.save(2, new Map([[1, 'FIXED']]));
      await component.onFileSelected({
        target: { files: [incorrectFile] },
      } as unknown as Event);
      fixture.detectChanges();
      expect(component.vm().file).toBe(file);
      expect(component.vm().isValidCSV).toBe(false);
      expect(component.selectedFileName()).toBe('test.pdf');
      expect(component.corrections.fields(2)[1].value).toBe('FIXED');
      expect(component.corrections.hasChangesSinceValidation()).toBe(true);
      component.onSubmit();
      component.uploadCorrectedFile();
      await flushSignalEffects(fixture);
      expect(
        actionsApiMock.bulkUploadApplicationListEntries,
      ).not.toHaveBeenCalled();
      const buttons = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('button'),
      );
      expect(
        buttons.find(
          (button) => button.textContent?.trim() === 'Upload corrected file',
        )?.disabled,
      ).toBe(true);
    });

    it('returns from the editor through the bulk-upload breadcrumb without losing saved corrections', async () => {
      prepareCorrection();
      component.corrections.save(2, new Map([[1, 'FIXED']]));
      component.editRecord(2);
      fixture.detectChanges();
      const element: HTMLElement = fixture.nativeElement;
      expect(element.querySelector('.govuk-back-link')).toBeNull();
      const links = Array.from(
        element.querySelectorAll<HTMLAnchorElement>('app-breadcrumbs a'),
      );
      expect(links.map((link) => link.textContent?.trim())).toEqual([
        'Applications list',
        'Applications list details',
        'Bulk upload',
      ]);
      links[2].click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(component.editingRow()).toBeNull();
      expect(component.corrections.fields(2)[1].value).toBe('FIXED');
      expect(element.querySelectorAll('app-breadcrumbs a')).toHaveLength(2);
    });

    it('keeps unsaved edits when leaving via the breadcrumb is declined', async () => {
      prepareCorrection();
      component.editRecord(2);
      component.editorDirty.set(true);
      fixture.detectChanges();
      const dialog = fixture.debugElement.query(
        By.directive(ConfirmationDialogComponent),
      ).componentInstance as ConfirmationDialogComponent;
      const confirm = jest.spyOn(dialog, 'confirm').mockReturnValue(of(false));
      const links = (
        fixture.nativeElement as HTMLElement
      ).querySelectorAll<HTMLAnchorElement>('app-breadcrumbs a');
      links[2].click();
      await fixture.whenStable();
      expect(confirm).toHaveBeenCalled();
      expect(component.editingRow()).toBe(2);
      expect(component.editorDirty()).toBe(true);
    });

    it('keeps an unsaved editor open when discard is declined', async () => {
      prepareCorrection();
      component.editRecord(2);
      component.editorDirty.set(true);
      fixture.detectChanges();
      const dialog = fixture.debugElement.query(
        By.directive(ConfirmationDialogComponent),
      ).componentInstance as ConfirmationDialogComponent;
      jest.spyOn(dialog, 'confirm').mockReturnValue(of(false));
      await component.cancelEdit();
      expect(component.editingRow()).toBe(2);
      expect(component.editorDirty()).toBe(true);
    });

    it('warns on browser unload for saved corrections, even with no pending job', () => {
      prepareCorrection();
      component.corrections.save(2, new Map([[1, 'FIXED']]));
      fixture.detectChanges();
      expect(
        window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
      ).toBe(false);
    });
  });
});
