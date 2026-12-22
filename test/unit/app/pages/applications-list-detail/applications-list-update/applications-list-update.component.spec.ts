import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';

import { ApplicationListAgeComponent } from '@components/application-list-age/application-list-age.component';
import { ApplicationsListUpdateComponent } from '@components/applications-list-detail/applications-list-update/applications-list-update.component';
import { ApplicationsListDetailState } from '@components/applications-list-detail/util/applications-list-detail.state';
import { SuggestionsFacade } from '@components/applications-list-form/facade/applications-list-form.facade';
import { ErrorItem } from '@components/error-summary/error-summary.component';
import {
  PageHeaderAction,
  PageHeaderComponent,
} from '@components/page-header/page-header.component';
import { DETAIL_ERROR_ANCHORS } from '@constants/application-list-detail-update/error-hrefs';
import {
  CLOSE_MESSAGES,
  DETAIL_FIELD_MESSAGES,
} from '@constants/application-list-detail-update/error-messages';
import {
  ApplicationCodesApi,
  ApplicationListEntriesApi,
  ApplicationListStatus,
} from '@openapi';
import * as buildPayload from '@util/build-payload';
import { PlaceFieldsState } from '@util/place-fields.base';
import { ApplicationListRow } from '@util/types/application-list/types';

describe('ApplicationsListUpdateComponent', () => {
  let component: ApplicationsListUpdateComponent;
  let fixture: ComponentFixture<ApplicationsListUpdateComponent>;
  let router: Pick<Router, 'navigate'>;
  let patchState: jest.Mock;
  let setUpdateRequest: jest.Mock;
  let incrementSubmitAttempt: jest.Mock;

  const mkForm = () =>
    new FormGroup({
      date: new FormControl<string | null>(null),
      time: new FormControl(null),
      description: new FormControl<string>(''),
      status: new FormControl<string | null>(null),
      court: new FormControl<string | null>(null),
      location: new FormControl<string | null>(null),
      cja: new FormControl<string | null>(null),
      duration: new FormControl(null),
    });

  const mkVm = (): ApplicationsListDetailState => ({
    currentPage: 1,
    pageSize: 10,
    totalPages: 1,
    totalEntries: 0,
    sortField: { key: 'sequenceNumber', direction: 'asc' },
    rows: [],
    selectedIds: new Set<string>(),
    selectedRows: [],
    allMatchingSelected: false,
    isLoading: false,
    isSelectingAll: false,
    updateDone: false,
    updateOfficialsDone: false,
    updateInvalid: false,
    moveDone: false,
    updateFeesDone: false,
    bulkUploadDone: false,
    deleteDone: false,
    bulkUploadBannerText: '',
    errorHint: '',
    errorSummary: [],
    preserveErrorSummaryOnLoad: false,
    hasPrefilledFromApi: false,
    createDone: false,
    getFilters: {},
    pdfLoading: false,
    previewRows: null,
    isFilterSelection: false,
    excludedEntryIds: new Set<string>(),
  });

  const mkPlaceState = (): PlaceFieldsState => ({
    courthouseSearch: '',
    cjaSearch: '',
    courtLocations: [],
    cja: [],
    filteredCourthouses: [],
    filteredCja: [],
  });

  const mkSuggestionsFacade = (): SuggestionsFacade => ({
    courthouseSearch: () => '',
    setCourthouseSearch: jest.fn(),
    filteredCourthouses: () => [],
    onCourthouseInputChange: jest.fn(),
    selectCourthouse: jest.fn(),
    cjaSearch: () => '',
    setCjaSearch: jest.fn(),
    filteredCja: () => [],
    onCjaInputChange: jest.fn(),
    selectCja: jest.fn(),
  });

  const setValidUpdateFormValues = () => {
    component.form().patchValue({
      date: '2026-02-10',
      time: { hours: 10, minutes: 30 },
      description: 'updated list',
      status: ApplicationListStatus.OPEN,
      court: 'ABC',
      location: '',
      cja: '',
      duration: null,
    });
  };

  const lastPatch = (): Partial<ApplicationsListDetailState> =>
    patchState.mock.calls.at(-1)[0] as Partial<ApplicationsListDetailState>;

  it('shows saved list age above the date form and ignores unsaved date edits', () => {
    fixture.componentRef.setInput('listRow', {
      date: '2026-01-01',
      status: ApplicationListStatus.OPEN,
    });
    fixture.detectChanges();
    const ageElement = fixture.debugElement.query(
      By.directive(ApplicationListAgeComponent),
    );
    const age = ageElement.componentInstance as ApplicationListAgeComponent;
    expect(age.details()).toBe(true);
    expect(age.date()).toBe('2026-01-01');
    expect(age.status()).toBe(ApplicationListStatus.OPEN);
    component.form().controls.date.setValue('2026-02-01');
    fixture.detectChanges();
    expect(age.date()).toBe('2026-01-01');
    const form = fixture.nativeElement.querySelector('form');
    expect(
      ageElement.nativeElement.compareDocumentPosition(form) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  beforeEach(async () => {
    router = {
      navigate: jest.fn().mockResolvedValue(true),
    };
    patchState = jest.fn();
    setUpdateRequest = jest.fn();
    incrementSubmitAttempt = jest.fn();

    await TestBed.configureTestingModule({
      imports: [ApplicationsListUpdateComponent],
      providers: [
        {
          provide: ApplicationListEntriesApi,
          useValue: { getApplicationListEntry: jest.fn() },
        },
        {
          provide: ApplicationCodesApi,
          useValue: { getApplicationCodeByCodeAndDate: jest.fn() },
        },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ApplicationsListUpdateComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('form', mkForm());
    fixture.componentRef.setInput('canModifyList', true);
    fixture.componentRef.setInput('statusOptions', []);
    fixture.componentRef.setInput('placeState', mkPlaceState());
    fixture.componentRef.setInput('id', 'list-1');
    fixture.componentRef.setInput('etag', null);
    fixture.componentRef.setInput('patchState', patchState);
    fixture.componentRef.setInput('vm', mkVm());
    fixture.componentRef.setInput('setUpdateRequest', setUpdateRequest);
    fixture.componentRef.setInput(
      'incrementSubmitAttempt',
      incrementSubmitAttempt,
    );
    fixture.componentRef.setInput('suggestionsFacade', mkSuggestionsFacade());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows an information alert when the saved court code is no longer current', () => {
    fixture.componentRef.setInput('originalListDetails', {
      ...component.form().getRawValue(),
      court: 'OLD',
    });
    fixture.componentRef.setInput('originalCourtId', 42);
    fixture.componentRef.setInput('currentCourtLocations', [
      { locationCode: 'NEW', courtId: 43, name: 'Current court' },
    ]);
    fixture.componentRef.setInput('courtLocationsLoaded', true);
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector(
      'app-alert[alerttype="information"]',
    ) as HTMLElement;
    expect(alert).toBeTruthy();
    expect(alert.textContent).toContain('OLD');
  });

  it('shows the alert when a current court reuses the saved code with a different ID', () => {
    fixture.componentRef.setInput('originalListDetails', {
      ...component.form().getRawValue(),
      court: 'SAME',
    });
    fixture.componentRef.setInput('originalCourtId', 42);
    fixture.componentRef.setInput('currentCourtLocations', [
      { locationCode: 'SAME', courtId: 43, name: 'Current court' },
    ]);
    fixture.componentRef.setInput('courtLocationsLoaded', true);
    fixture.detectChanges();

    expect(component.historicalCourtSaved()).toBe(true);
    expect(fixture.nativeElement.querySelector('app-alert')).toBeTruthy();
  });

  it('waits for court locations to load and hides the alert for the saved ID', () => {
    fixture.componentRef.setInput('originalListDetails', {
      ...component.form().getRawValue(),
      court: 'SAME',
    });
    fixture.componentRef.setInput('originalCourtId', 42);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-alert')).toBeNull();

    fixture.componentRef.setInput('currentCourtLocations', [
      { locationCode: 'SAME', courtId: 42, name: 'Saved court' },
    ]);
    fixture.componentRef.setInput('courtLocationsLoaded', true);
    fixture.detectChanges();

    expect(component.historicalCourtSaved()).toBe(false);
    expect(fixture.nativeElement.querySelector('app-alert')).toBeNull();
  });

  it('makes list details view-only and prevents update and close handlers', () => {
    fixture.componentRef.setInput('canModifyList', false);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector<HTMLFieldSetElement>('fieldset')?.disabled).toBe(
      true,
    );
    expect(root.querySelector('button[type="submit"]')).toBeNull();
    const header = fixture.debugElement.query(By.directive(PageHeaderComponent))
      .componentInstance as PageHeaderComponent;
    expect(header.actions()).toEqual([]);

    component.onUpdate();
    component.onCloseListClick();
    expect(setUpdateRequest).not.toHaveBeenCalled();
    expect(incrementSubmitAttempt).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('disables Update while an update is pending', () => {
    fixture.componentRef.setInput('updatePending', true);
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        'button[type="submit"]',
      )?.disabled,
    ).toBe(true);
  });

  it('provides a delete-list action with list-detail navigation state', () => {
    const listRow = {
      id: 'list-1',
      entries: 0,
    } as ApplicationListRow;
    fixture.componentRef.setInput('listRow', listRow);
    fixture.detectChanges();

    const pageHeader = fixture.debugElement.query(
      By.directive(PageHeaderComponent),
    ).componentInstance as PageHeaderComponent;

    expect(pageHeader.actions()).toEqual<PageHeaderAction[]>([
      {
        label: 'Delete list',
        variant: 'warning',
        routerLink: ['delete'],
        state: { listRow, fromListDetails: true },
      },
      {
        label: 'Close list',
        variant: 'secondary',
        onClick: expect.any(Function),
      },
    ]);
  });

  it('detects close errors', () => {
    component.form().setErrors({
      closeNotPermitted: { noClose: ['missing'] },
    });

    expect(component.hasCloseErrors()).toBe(true);
    expect(component.closeErrorText()).toBe(
      'You cannot close this list. See the error summary for details.',
    );
  });

  it('uses returned close error text from the detail page state', () => {
    fixture.componentRef.setInput('vm', {
      ...mkVm(),
      updateInvalid: true,
      errorSummary: [
        {
          id: 'status-close',
          href: '#status',
          text: 'List cannot be closed.',
        },
      ],
    });
    fixture.detectChanges();

    expect(component.hasCloseErrors()).toBe(true);
    expect(component.closeErrorText()).toBe('List cannot be closed.');
  });

  it('keeps the submitted close duration message after the draft is edited', () => {
    fixture.componentRef.setInput('originalListDetails', {
      date: '2026-02-10',
      time: { hours: 10, minutes: 30 },
      description: 'original list',
      status: ApplicationListStatus.OPEN,
      court: 'ABC',
      location: '',
      cja: '',
      duration: { hours: 0, minutes: 0 },
    });
    component.onCloseListClick();
    component.form().controls.duration.setValue({ hours: 1, minutes: 0 });

    expect(component.hasDurationCloseError()).toBe(true);
    expect(component.durationCloseErrorText()).toBe(
      CLOSE_MESSAGES.durationNonPositive,
    );
  });

  it('onCloseListClick uses saved list details, including duration, and sets the close payload status to CLOSED', () => {
    fixture.componentRef.setInput('originalCourtId', 42);
    fixture.componentRef.setInput('selectedCourtId', 43);
    fixture.componentRef.setInput('originalListDetails', {
      date: '2026-02-10',
      time: { hours: 10, minutes: 30 },
      description: 'original list',
      status: ApplicationListStatus.OPEN,
      court: 'ABC',
      location: '',
      cja: '',
      duration: { hours: 1, minutes: 0 },
    });
    component.form().patchValue({
      description: 'edited list',
      duration: { hours: 0, minutes: 0 },
    });

    component.onCloseListClick();

    expect(router.navigate).toHaveBeenCalledWith(
      ['/applications-list', 'list-1', 'close'],
      {
        state: expect.objectContaining({
          closeRequest: expect.objectContaining({
            payload: expect.objectContaining({
              description: 'original list',
              status: ApplicationListStatus.CLOSED,
              durationHours: 1,
              durationMinutes: 0,
              courtId: 42,
            }),
          }),
        }),
      },
    );
  });

  it('onCloseListClick does not navigate before the original list detail loads', () => {
    component.onCloseListClick();

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('onCloseListClick does not navigate when duration is 00:00', () => {
    fixture.componentRef.setInput('originalListDetails', {
      date: '2026-02-10',
      time: { hours: 10, minutes: 30 },
      description: 'original list',
      status: ApplicationListStatus.OPEN,
      court: 'ABC',
      location: '',
      cja: '',
      duration: { hours: 0, minutes: 0 },
    });
    component.form().patchValue({
      status: ApplicationListStatus.OPEN,
      duration: { hours: 1, minutes: 0 },
    });

    component.onCloseListClick();

    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.form().errors).toEqual({
      closeNotPermitted: {
        noClose: [CLOSE_MESSAGES.durationNonPositive],
      },
    });
    expect(component.form().controls.duration.errors).toEqual({
      closeDurationMissing: true,
      durationErrorText: CLOSE_MESSAGES.durationNonPositive,
    });
    expect(lastPatch()).toEqual({
      updateInvalid: true,
      errorHint: 'There is a problem',
      errorSummary: [
        {
          id: DETAIL_ERROR_ANCHORS.duration_hours,
          href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
          text: CLOSE_MESSAGES.durationNonPositive,
        },
      ],
    });
  });

  it('returns empty duration error text when non-string', () => {
    component.form().get('duration')?.setErrors({
      durationErrorText: true,
    });

    expect(component.durationCloseErrorText()).toBe('');
  });

  it('onUpdate: when not closing, submits update request directly', () => {
    setValidUpdateFormValues();

    component.onUpdate();

    expect(incrementSubmitAttempt).toHaveBeenCalledTimes(1);
    expect(setUpdateRequest).toHaveBeenCalledTimes(1);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('preserves the saved court ID when other list fields change', () => {
    setValidUpdateFormValues();
    fixture.componentRef.setInput('selectedCourtId', 42);
    component.onUpdate();

    expect(setUpdateRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          courtLocationCode: 'ABC',
          courtId: 42,
        }),
      }),
    );
  });

  it('uses the selected replacement court ID even when the code is unchanged', () => {
    setValidUpdateFormValues();
    fixture.componentRef.setInput('selectedCourtId', 43);
    component.onUpdate();

    expect(setUpdateRequest.mock.calls[0][0].payload).toEqual(
      expect.objectContaining({ courtLocationCode: 'ABC', courtId: 43 }),
    );
  });

  it('omits court ID for an alternative location', () => {
    setValidUpdateFormValues();
    component
      .form()
      .patchValue({ court: '', location: 'Other place', cja: '01' });
    fixture.componentRef.setInput('selectedCourtId', 42);
    component.onUpdate();

    expect(setUpdateRequest.mock.calls[0][0].payload).toEqual(
      expect.objectContaining({
        otherLocationDescription: 'Other place',
        cjaCode: '01',
      }),
    );
    expect(setUpdateRequest.mock.calls[0][0].payload).not.toHaveProperty(
      'courtId',
    );
  });

  it('onUpdate: patches invalid state and error summary when validation errors exist', () => {
    setValidUpdateFormValues();
    component.form().controls.date.setErrors({
      required: true,
      dateInvalid: true,
    });

    component.onUpdate();

    expect(incrementSubmitAttempt).toHaveBeenCalledTimes(1);
    expect(setUpdateRequest).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(lastPatch()).toEqual({
      updateInvalid: true,
      errorHint: 'There is a problem',
      errorSummary: [
        {
          id: 'date',
          href: `#${DETAIL_ERROR_ANCHORS.date}`,
          text: DETAIL_FIELD_MESSAGES.date.dateInvalid,
        },
      ],
    });
  });

  it('onUpdate: patches the payload build error when normalization throws', () => {
    setValidUpdateFormValues();
    component.form().controls.status.setValue('not-a-status');

    component.onUpdate();

    expect(setUpdateRequest).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(lastPatch()).toEqual({
      updateInvalid: true,
      errorHint: 'status invalid',
    });
  });

  it('onUpdate: stringifies non-Error payload build failures', () => {
    setValidUpdateFormValues();
    const buildPayloadSpy = jest
      .spyOn(buildPayload, 'buildNormalizedPayload')
      .mockImplementation(() => {
        throw new Error('payload failed');
      });

    component.onUpdate();

    expect(setUpdateRequest).not.toHaveBeenCalled();
    expect(lastPatch()).toEqual({
      updateInvalid: true,
      errorHint: 'payload failed',
    });

    buildPayloadSpy.mockRestore();
  });

  it('onUpdate: includes finite numeric duration values in the update request', () => {
    setValidUpdateFormValues();
    component.form().controls.duration.setValue({ hours: 2, minutes: 45 });

    component.onUpdate();

    expect(setUpdateRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          durationHours: 2,
          durationMinutes: 45,
        }),
      }),
    );
  });

  it('onUpdate: resets an omitted duration to zero in the update request', () => {
    setValidUpdateFormValues();

    component.onUpdate();

    expect(setUpdateRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          durationHours: 0,
          durationMinutes: 0,
        }),
      }),
    );
  });

  it('coerces numeric duration strings and ignores blank or invalid strings', () => {
    const toNum = (
      component as unknown as {
        toNum(v: string | number | null | undefined): number | undefined;
      }
    ).toNum.bind(component);

    expect(toNum(' 4 ')).toBe(4);
    expect(toNum(' ')).toBeUndefined();
    expect(toNum('not-a-number')).toBeUndefined();
  });

  it('ignores non-finite numeric duration values', () => {
    const toNum = (
      component as unknown as {
        toNum(v: string | number | null | undefined): number | undefined;
      }
    ).toNum.bind(component);

    expect(toNum(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(toNum(Number.NaN)).toBeUndefined();
  });

  it('onUpdate: replaces generic duration errors with hours and minutes errors', () => {
    setValidUpdateFormValues();
    component.form().controls.duration.setErrors({
      durationInvalid: true,
      hoursErrorText: 'Enter valid hours',
      minutesErrorText: 'Enter valid minutes',
      durationErrorText: 'Enter valid hours',
    });

    component.onUpdate();

    expect(lastPatch().errorSummary).toEqual([
      {
        id: DETAIL_ERROR_ANCHORS.duration_hours,
        href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
        text: 'Enter valid hours',
      },
      {
        id: DETAIL_ERROR_ANCHORS.duration_minutes,
        href: `#${DETAIL_ERROR_ANCHORS.duration_minutes}`,
        text: 'Enter valid minutes',
      },
    ]);
  });

  it('onUpdate: uses duration-level close validation text when part-specific duration messages are absent', () => {
    setValidUpdateFormValues();
    component.form().controls.status.setValue(ApplicationListStatus.CLOSED);
    component.form().controls.duration.setErrors({
      closeDurationMissing: true,
      durationErrorText: CLOSE_MESSAGES.durationMissing,
    });

    component.onUpdate();

    expect(lastPatch().errorSummary).toEqual([
      {
        id: DETAIL_ERROR_ANCHORS.duration_hours,
        href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
        text: CLOSE_MESSAGES.durationMissing,
      },
    ]);
  });

  it('onUpdate: falls back to the default duration invalid message when no custom duration text is present', () => {
    setValidUpdateFormValues();
    component.form().controls.duration.setErrors({
      durationInvalid: true,
      hoursErrorText: '   ',
      minutesErrorText: true,
    });

    component.onUpdate();

    expect(lastPatch().errorSummary).toEqual([
      {
        id: DETAIL_ERROR_ANCHORS.duration_hours,
        href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
        text: DETAIL_FIELD_MESSAGES.duration.durationInvalid,
      },
    ]);
  });

  it('onUpdate: skips duplicate close duration reasons when duration has its own close error', () => {
    setValidUpdateFormValues();
    component.form().controls.status.setValue(ApplicationListStatus.CLOSED);
    component.form().controls.duration.setErrors({
      closeDurationMissing: true,
      durationErrorText: CLOSE_MESSAGES.durationMissing,
    });
    component.form().setValidators(() => ({
      closeNotPermitted: {
        noClose: [
          CLOSE_MESSAGES.durationMissing,
          CLOSE_MESSAGES.durationNonPositive,
          'There are unresolved applications.',
        ],
      },
    }));

    component.onUpdate();

    expect(lastPatch().errorSummary).toEqual([
      {
        id: DETAIL_ERROR_ANCHORS.duration_hours,
        href: `#${DETAIL_ERROR_ANCHORS.duration_hours}`,
        text: CLOSE_MESSAGES.durationMissing,
      },
      {
        id: 'status-close-3',
        href: '#status',
        text: 'There are unresolved applications.',
      },
    ]);
  });

  it('deduplicates error summary items by id and drops items without an id', () => {
    const result = (
      component as unknown as {
        dedupeById(items: ErrorItem[]): ErrorItem[];
      }
    ).dedupeById([
      { text: 'Missing id' },
      { id: 'date', href: '#date-day', text: 'First date error' },
      { id: 'date', href: '#date-month', text: 'Second date error' },
      { id: 'time', href: '#time-hours', text: 'Time error' },
    ]);

    expect(result).toEqual([
      { id: 'date', href: '#date-day', text: 'First date error' },
      { id: 'time', href: '#time-hours', text: 'Time error' },
    ]);
  });
});
