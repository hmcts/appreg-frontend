import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of, throwError } from 'rxjs';

import { ResultSelected } from '@components/applications-list-detail/result-selected/result-selected.component';
import * as bannersUtil from '@components/applications-list-entry-detail/util/banners.util';
import { ApplicationEntriesResultContext } from '@components/applications-list-entry-detail/util/routing-state-util';
import { ErrorItem } from '@components/error-summary/error-summary.component';
import { ENTRY_SUCCESS_MESSAGES } from '@constants/application-list-entry/success-messages';
import { ApplicationListEntryResultsApi, ResultGetDto } from '@openapi';
import {
  ApplicationListEntryResultsFacade,
  BulkResultRemoval,
} from '@services/applications-list-entry/application-list-entry-results.facade';
import { PendingResultRow } from '@shared-types/result-code/result-code-row';

describe('ResultSelectedComponent', () => {
  let component: ResultSelected;
  let fixture: ComponentFixture<ResultSelected>;
  let navigate: jest.SpiedFunction<Router['navigate']>;

  const mockActivatedRoute = {
    snapshot: {
      paramMap: convertToParamMap({
        id: '73d0276f-42a3-4150-b2fd-d9b2d56b359c',
      }),
    },
  };

  let mockApi: {
    bulkDeleteResultEntries: jest.Mock;
    bulkResultApplicationListEntries: jest.Mock;
    createApplicationListEntryResult: jest.Mock;
    getApplicationListEntryResults: jest.Mock;
    updateApplicationListEntryResult: jest.Mock;
  };

  beforeEach(async () => {
    history.replaceState({}, '');
    mockApi = {
      bulkDeleteResultEntries: jest.fn().mockReturnValue(of(null)),
      bulkResultApplicationListEntries: jest.fn().mockReturnValue(of([])),
      createApplicationListEntryResult: jest.fn().mockReturnValue(of(null)),
      getApplicationListEntryResults: jest
        .fn()
        .mockReturnValue(of({ content: [] })),
      updateApplicationListEntryResult: jest.fn().mockReturnValue(of(null)),
    };

    await TestBed.configureTestingModule({
      imports: [ResultSelected],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: ApplicationListEntryResultsApi, useValue: mockApi },
        { provide: PLATFORM_ID, useValue: 'browser' },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    fixture = TestBed.createComponent(ResultSelected);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('returns to the list details when opened without a selection', () => {
    history.replaceState({}, '');
    navigate.mockClear();
    component.ngOnInit();
    fixture.detectChanges();

    expect(component.rows).toEqual([]);
    expect(navigate).toHaveBeenCalledWith(
      ['/applications-list', component.listId],
      { replaceUrl: true },
    );
    expect(mockApi.bulkResultApplicationListEntries).not.toHaveBeenCalled();
  });

  it('ngOnInit should set rows from history.state and default the removed-applications alert to false', () => {
    const sampleRows = [
      { id: 'r1', sequenceNumber: '1' },
      { id: 'r2', sequenceNumber: '2' },
    ] as ApplicationEntriesResultContext[];

    history.replaceState(
      {
        resultingApplications: sampleRows,
      },
      '',
    );

    component.ngOnInit();

    expect(component.listId).toBe('73d0276f-42a3-4150-b2fd-d9b2d56b359c');
    expect(component.rows).toEqual(sampleRows);
    expect(component.showRemovedApplicationsAlert()).toBe(false);
  });

  it('ngOnInit should show the removed-applications alert when navigation state requests it', () => {
    history.replaceState(
      {
        removedApplicationsWarning: true,
      },
      '',
    );

    component.ngOnInit();

    expect(component.showRemovedApplicationsAlert()).toBe(true);
  });

  it('sorts rows client-side and resets to the first page', () => {
    component.rows = Array.from({ length: 11 }, (_, index) => ({
      id: `r${index}`,
      sequenceNumber: `${index}`,
    })) as ApplicationEntriesResultContext[];
    component.onPageChange(1);
    component.onSortChange({ key: 'sequenceNumber', direction: 'desc' });

    expect(component.currentPage()).toBe(0);
    expect(component.paginatedRows()[0].sequenceNumber).toBe('10');
    expect(component.totalPages()).toBe(2);
  });

  it('returns only the selected page of rows', () => {
    component.rows = Array.from({ length: 21 }, (_, index) => ({
      id: `r${index}`,
    })) as ApplicationEntriesResultContext[];
    component.onPageChange(2);

    expect(component.paginatedRows()).toHaveLength(1);
    expect(component.paginatedRows()[0].id).toBe('r20');
  });

  it('onPendingChange should call facade.setPending with provided rows', () => {
    const setPendingSpy = jest.spyOn(
      ApplicationListEntryResultsFacade.prototype,
      'setPending',
    );

    const setErrorSummarySpy = jest.spyOn(component.errorSummaryItems, 'set');

    const pendingRows: PendingResultRow[] = [
      {
        kind: 'pending',
        tempId: 'temp-001',
        resultCode: 'RC001',
        display: 'Sample Result Display',
        wordingFields: [
          {
            key: 'Applicant officer',
            value: '12345678',
          },
          {
            key: 'date',
            value: '31/12/2026',
          },
        ],
        wording: 'This is a test 12345678 with a 31/12/2026',
      },
    ];

    component.onPendingChange(pendingRows);

    expect(setPendingSpy).toHaveBeenCalledTimes(1);
    expect(setPendingSpy).toHaveBeenCalledWith(pendingRows);

    expect(setErrorSummarySpy).not.toHaveBeenCalled();

    setPendingSpy.mockRestore();
    setErrorSummarySpy.mockRestore();
  });

  it('onPendingChange should clear errorSummaryItems when passed an empty array', () => {
    const setPendingSpy = jest.spyOn(
      ApplicationListEntryResultsFacade.prototype,
      'setPending',
    );

    const setErrorSummarySpy = jest.spyOn(component.errorSummaryItems, 'set');

    component.onPendingChange([] as PendingResultRow[]);

    expect(setPendingSpy).toHaveBeenCalledTimes(1);
    expect(setPendingSpy).toHaveBeenCalledWith([]);

    expect(setErrorSummarySpy).toHaveBeenCalledTimes(1);
    expect(setErrorSummarySpy).toHaveBeenCalledWith([]);

    setPendingSpy.mockRestore();
    setErrorSummarySpy.mockRestore();
  });

  it('createdEntryResults exposes one representative card per logical result group', () => {
    const facadeInstance = (
      component as unknown as {
        resultsFacade: ApplicationListEntryResultsFacade;
      }
    ).resultsFacade;

    facadeInstance.addCreatedEntryResults([
      {
        id: 'result-1',
        entryId: 'entry-1',
        resultCode: 'RC1',
        wording: {
          template: 'Same wording',
          'substitution-key-constraints': [],
        },
      },
      {
        id: 'result-2',
        entryId: 'entry-2',
        resultCode: 'RC1',
        wording: {
          template: 'Same wording',
          'substitution-key-constraints': [],
        },
      },
      {
        id: 'result-3',
        entryId: 'entry-3',
        resultCode: 'RC2',
        wording: {
          template: 'Different wording',
          'substitution-key-constraints': [],
        },
      },
    ]);

    expect(component.createdEntryResults()).toHaveLength(2);
    expect(component.createdEntryResults().map((result) => result.id)).toEqual([
      'result-1',
      'result-3',
    ]);
  });

  it('onSubmitResults returns early if listId missing or rows empty (no API calls)', () => {
    component.listId = '';
    component.rows = [];

    const facadeInstance = (
      component as unknown as {
        resultsFacade: ApplicationListEntryResultsFacade;
      }
    ).resultsFacade;
    const submitSpy = jest.spyOn(
      facadeInstance,
      'submitResultChangesForEntries',
    );

    component.onSubmitResults({
      pendingToCreate: [],
      existingToUpdate: [],
    });

    expect(submitSpy).not.toHaveBeenCalled();
    expect(component.isSubmitting()).toBe(false);
  });

  it('onSubmitResults sends one bulk request and shows success when it succeeds', () => {
    component.listId = 'list-success';
    const createdResult = {
      id: 'result-1',
      entryId: 'entry-1',
      resultCode: 'ADJ',
      wording: {
        template: 'Adjourned',
        'substitution-key-constraints': [],
      },
    } as ResultGetDto;
    mockApi.bulkResultApplicationListEntries.mockReturnValueOnce(
      of([createdResult]),
    );
    component.rows = [
      {
        id: 'entry-1',
        sequenceNumber: '10',
        applicant: 'A',
        respondent: 'R',
        title: 'T',
      },
      {
        id: 'entry-2',
        sequenceNumber: '20',
        applicant: 'B',
        respondent: 'S',
        title: 'U',
      },
    ] as ApplicationEntriesResultContext[];

    const focusSuccessSpy = jest
      .spyOn(bannersUtil, 'focusSuccessBanner')
      .mockImplementation(() => {});

    component.onSubmitResults({
      pendingToCreate: [
        {
          kind: 'pending',
          tempId: 'tmp_ebf79d63-080b-46fa-938a-f5d82874b234',
          resultCode: 'ADJ',
          display: 'ADJ - Adjourned',
          wordingFields: [],
          wording: '-',
        },
        {
          kind: 'pending',
          tempId: 'tmp_123-123',
          resultCode: 'FRB',
          display: 'FRB - Fee Remitted (Benefits)',
          wordingFields: [],
          wording: '-',
        },
      ],
      existingToUpdate: [],
    });

    expect(mockApi.bulkResultApplicationListEntries).toHaveBeenCalledTimes(2);
    expect(mockApi.bulkResultApplicationListEntries).toHaveBeenCalledWith({
      listId: 'list-success',
      bulkResultDto: {
        entryIds: ['entry-1', 'entry-2'],
        result: {
          resultCode: 'ADJ',
          wordingFields: [],
        },
      },
    });
    expect(mockApi.bulkResultApplicationListEntries).toHaveBeenCalledWith({
      listId: 'list-success',
      bulkResultDto: {
        entryIds: ['entry-1', 'entry-2'],
        result: {
          resultCode: 'FRB',
          wordingFields: [],
        },
      },
    });
    expect(mockApi.createApplicationListEntryResult).not.toHaveBeenCalled();
    expect(mockApi.getApplicationListEntryResults).not.toHaveBeenCalled();
    expect(component.createdEntryResults()).toEqual([createdResult]);
    expect(component.errorSummaryItems()).toEqual([]);
    expect(component.successBanner()).toEqual({
      heading: 'Result codes applied successfully',
      body: "Result code(s) 'ADJ, FRB' applied successfully to application list entries",
    });
    expect(component.isSubmitting()).toBe(false);

    const injectedPlatformId = TestBed.inject(PLATFORM_ID);
    expect(focusSuccessSpy).toHaveBeenCalledTimes(1);
    expect(focusSuccessSpy).toHaveBeenCalledWith(injectedPlatformId);

    focusSuccessSpy.mockRestore();
  });

  it('onSubmitResults handles one bulk validation error and keeps pending data available', () => {
    component.listId = 'list-error';
    component.rows = [
      {
        id: 'entry-1',
        sequenceNumber: '10',
        applicant: 'A',
        respondent: 'R',
        title: 'T',
      },
    ] as ApplicationEntriesResultContext[];

    const pendingRow = {
      kind: 'pending',
      tempId: 'tmp_ebf79d63-080b-46fa-938a-f5d82874b234',
      resultCode: 'ADJ',
      display: 'ADJ - Adjourned',
      wordingFields: [{ key: 'Date', value: '2026-03-04' }],
      wording: '-',
    } as PendingResultRow;

    const facadeInstance = (
      component as unknown as {
        resultsFacade: ApplicationListEntryResultsFacade;
      }
    ).resultsFacade;
    component.onPendingChange([pendingRow]);

    mockApi.bulkResultApplicationListEntries.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            statusText: 'Bad Request',
            error: {
              title: 'Validation failed',
              errors: {
                resultCode: ['Result code is not valid for this list'],
              },
            },
          }),
      ),
    );

    component.onSubmitResults({
      pendingToCreate: [pendingRow],
      existingToUpdate: [],
    });

    expect(mockApi.bulkResultApplicationListEntries).toHaveBeenCalledTimes(1);
    expect(mockApi.createApplicationListEntryResult).not.toHaveBeenCalled();
    expect(mockApi.getApplicationListEntryResults).not.toHaveBeenCalled();
    expect(component.successBanner()).toBeNull();
    expect(component.errorSummaryItems()).toEqual([
      { text: 'Result code is not valid for this list' },
    ]);
    expect(component.isSubmitting()).toBe(false);
    expect(facadeInstance.pendingRows()).toEqual([pendingRow]);
  });

  it('onSubmitResults ignores duplicate submissions while a bulk request is in flight', () => {
    component.listId = 'list-submitting';
    component.rows = [
      {
        id: 'entry-1',
        sequenceNumber: '10',
        applicant: 'A',
        respondent: 'R',
        title: 'T',
      },
    ] as ApplicationEntriesResultContext[];
    component.isSubmitting.set(true);

    const facadeInstance = (
      component as unknown as {
        resultsFacade: ApplicationListEntryResultsFacade;
      }
    ).resultsFacade;
    const submitSpy = jest.spyOn(
      facadeInstance,
      'submitResultChangesForEntries',
    );

    component.onSubmitResults({
      pendingToCreate: [
        {
          kind: 'pending',
          tempId: 'tmp_ebf79d63-080b-46fa-938a-f5d82874b234',
          resultCode: 'ADJ',
          display: 'ADJ - Adjourned',
          wordingFields: [],
          wording: '-',
        },
      ],
      existingToUpdate: [],
    });

    expect(submitSpy).not.toHaveBeenCalled();
    submitSpy.mockRestore();
  });

  it('onRemoveResult returns early when listId is missing (no facade call)', () => {
    component.listId = '';

    const facadeInstance = (
      component as unknown as {
        resultsFacade: ApplicationListEntryResultsFacade;
      }
    ).resultsFacade;

    const removeSpy = jest.spyOn(
      facadeInstance,
      'removeCreatedEntryResultGroup',
    );

    component.onRemoveResult('result-1');

    expect(removeSpy).not.toHaveBeenCalled();

    removeSpy.mockRestore();
  });

  it('onRemoveResult success path: calls facade.removeResult and sets success banner', () => {
    component.listId = 'list-123';
    const facade = (
      component as unknown as {
        resultsFacade: ApplicationListEntryResultsFacade;
      }
    ).resultsFacade;

    const removeSpy = jest
      .spyOn(facade, 'removeCreatedEntryResultGroup')
      .mockImplementation(
        (
          _listId: string,
          _resultId: string,
          onSuccess?: (results: BulkResultRemoval[]) => void,
        ): void => {
          onSuccess?.([
            {
              entryId: '73d0276f-42a3-4150-b2fd-d9b2d56b359c',
              resultId: 'result-xyz',
              success: true,
            },
            {
              entryId: 'different-entry',
              resultId: 'result-abc',
              success: true,
            },
          ]);
        },
      );

    const successBannerSpy = jest.spyOn(component.successBanner, 'set');

    component.onRemoveResult('result-xyz');

    expect(removeSpy).toHaveBeenCalledWith(
      'list-123',
      'result-xyz',
      expect.any(Function),
      expect.any(Function),
    );

    expect(successBannerSpy).toHaveBeenCalledWith(
      ENTRY_SUCCESS_MESSAGES.resultsRemoved,
    );

    successBannerSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('onRemoveResult error path: calls facade and applies mapped error', () => {
    component.listId = 'list-456';
    const facade = (
      component as unknown as {
        resultsFacade: ApplicationListEntryResultsFacade;
      }
    ).resultsFacade;

    const error = new Error('fail');

    const removeSpy = jest
      .spyOn(facade, 'removeCreatedEntryResultGroup')
      .mockImplementation(
        (
          _listId: string,
          _resultId: string,
          onSuccess?: (results: BulkResultRemoval[]) => void,
        ): void => {
          onSuccess?.([
            {
              entryId: '73d0276f-42a3-4150-b2fd-d9b2d56b359c',
              resultId: 'bad-id',
              success: false,
              error,
            },
          ]);
        },
      );

    const applyMappedErrorSpy = jest.spyOn(
      component as unknown as { applyMappedError: (e: unknown) => void },
      'applyMappedError',
    );

    component.onRemoveResult('bad-id');

    expect(applyMappedErrorSpy).toHaveBeenCalledWith(error);

    applyMappedErrorSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('onError should set errorSummaryItems and increment submitAttempt', () => {
    const errors = [
      { text: 'Error 1', href: '#field1' },
    ] as unknown as ErrorItem[];

    const setSpy = jest.spyOn(component.errorSummaryItems, 'set');
    const initialSubmitAttempt = component.submitAttempt();

    component.onError(errors);

    expect(setSpy).toHaveBeenCalledTimes(1);
    expect(setSpy).toHaveBeenCalledWith(errors);
    expect(component.submitAttempt()).toBe(initialSubmitAttempt + 1);
    setSpy.mockRestore();
  });
});
