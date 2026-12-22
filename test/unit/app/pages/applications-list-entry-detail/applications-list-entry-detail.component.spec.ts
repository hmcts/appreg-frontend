// applications-list-entry-detail.spec.ts

import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { cloneDeep } from 'lodash';
import { Observable, Subject, of, throwError } from 'rxjs';

import {
  ApplicationsListEntryDetail,
  ERROR_HREFS,
} from '@components/applications-list-entry-detail/applications-list-entry-detail.component';
import {
  buildOfficialsFromFormValue,
  officialsToFormPatch,
} from '@components/applications-list-entry-detail/util/entry-detail.form';
import * as routingStateUtil from '@components/applications-list-entry-detail/util/routing-state-util';
import { ResultWordingSectionComponent } from '@components/result-wording-section/result-wording-section.component';
import { WordingSectionComponent } from '@components/wording-section/wording-section.component';
import { ENTRY_SUCCESS_MESSAGES } from '@constants/application-list-entry/success-messages';
import {
  ApplicationCodeGetDetailDto,
  ApplicationCodePage,
  ApplicationCodesApi,
  ApplicationListEntriesApi,
  EntryGetDetailDto,
  EntryUpdateDto,
  FeeStatus,
  GetApplicationCodesRequestParams,
  OfficialType,
  PaymentStatus,
  StandardApplicantGetDetailDto,
  StandardApplicantPage,
  StandardApplicantsApi,
  TemplateConstraintTypeEnum,
  UpdateApplicationListEntryRequestParams,
} from '@openapi';
import { ApplicationListEntryFormService } from '@services/applications-list-entry/application-list-entry-form.service';
import { ApplicationsListEntryFormValue } from '@shared-types/applications-list-entry-create/application-list-entry-form';
import type { AddFeeDetailsPayload } from '@shared-types/civil-fee/civil-fee';
import type { PendingResultRow } from '@shared-types/result-code/result-code-row';
import type { ResultSectionSubmitPayload } from '@shared-types/result-wording-section/result-section.types';
import * as civilFeeUtils from '@util/civil-fee-utils';

type GetCodesFn = (
  params: GetApplicationCodesRequestParams,
  observe?: 'body',
  reportProgress?: boolean,
  options?: { transferCache?: boolean; context?: unknown },
) => Observable<ApplicationCodePage>;

type GetEntryFn = (
  params: { listId: string; entryId: string },
  observe?: 'body',
  reportProgress?: boolean,
  options?: { transferCache?: boolean; context?: unknown },
) => Observable<EntryGetDetailDto>;

type UpdateEntryFn = (
  params: UpdateApplicationListEntryRequestParams,
  observe?: 'body',
  reportProgress?: boolean,
  options?: { transferCache?: boolean; context?: unknown },
) => Observable<unknown>;

type GetCodeDetailFn = (
  params: { code: string; date: string },
  observe?: 'body',
  reportProgress?: boolean,
  options?: { transferCache?: boolean; context?: unknown },
) => Observable<ApplicationCodeGetDetailDto>;

type GetStandardApplicantDetailFn = (
  params: { id: number },
  observe?: 'body',
  reportProgress?: boolean,
  options?: { transferCache?: boolean; context?: unknown },
) => Observable<StandardApplicantGetDetailDto>;

type GetStandardApplicantsFn = (
  params?: {
    code?: string;
    name?: string;
    pageNumber?: number;
    pageSize?: number;
    sort?: string[];
  },
  observe?: 'body',
  reportProgress?: boolean,
  options?: { transferCache?: boolean; context?: unknown },
) => Observable<StandardApplicantPage>;

type PaymentRefApplier = {
  applyPaymentRefReturn: (updatedRowId: string, newRef: string) => void;
};

type EntryDetailWithWordingSnapshot = EntryGetDetailDto & {
  wordingFields?: string[];
};

const makePendingResultRow = (
  overrides: Partial<PendingResultRow> = {},
): PendingResultRow => ({
  kind: 'pending',
  tempId: 'tmp-result-1',
  resultCode: 'RC1',
  display: 'RC1 - Result one',
  wordingFields: [{ key: 'Date', value: '2026-03-04' }],
  wording: 'Result wording',
  ...overrides,
});

const makeResultPayload = (
  overrides: Partial<ResultSectionSubmitPayload> = {},
): ResultSectionSubmitPayload => ({
  pendingToCreate: [],
  existingToUpdate: [],
  ...overrides,
});

describe('ApplicationsListEntryDetail', () => {
  it('restores a staged same-code record and summary after payment navigation', () => {
    component.form.patchValue({
      applicantType: 'standard',
      standardApplicantCode: 'SA1',
    });
    component.onSelectedStandardApplicantSummaryChanged({
      code: 'SA1',
      name: 'Replacement',
      standardApplicantId: 20,
    });
    const snapshot = component['buildEntryDetailSnapshot']();
    component.form.controls.standardApplicantId?.setValue(10);
    component.onSelectedStandardApplicantSummaryChanged(null);
    component['applyEntryDetailSnapshot'](snapshot);
    expect(component.form.controls.standardApplicantId?.value).toBe(20);
    expect(component['pendingStandardApplicantSummary']).toEqual({
      code: 'SA1',
      name: 'Replacement',
      standardApplicantId: 20,
    });
  });
  let fixture: ComponentFixture<ApplicationsListEntryDetail>;
  let component: ApplicationsListEntryDetail;
  const locationStub = {
    getState: jest.fn(),
  } as unknown as Location;

  let mockGetApplicationCodeById: jest.Mock;
  let mockGetApplicationCodes: jest.MockedFunction<GetCodesFn>;
  let mockGetApplicationCodeByCodeAndDate: jest.MockedFunction<GetCodeDetailFn>;
  let mockGetStandardApplicants: jest.MockedFunction<GetStandardApplicantsFn>;
  let mockGetStandardApplicantById: jest.MockedFunction<GetStandardApplicantDetailFn>;
  let mockGetApplicationListEntry: jest.MockedFunction<GetEntryFn>;
  let mockUpdateApplicationListEntry: jest.MockedFunction<UpdateEntryFn>;

  const routeStub: ActivatedRoute = {
    snapshot: {
      paramMap: convertToParamMap({
        listId: 'AL-1',
        entryId: 'EN-1',
        id: 'AL-1',
      }),
      queryParamMap: convertToParamMap({ entryId: 'EN-1', appListId: 'AL-1' }),
    },
  } as ActivatedRoute;

  beforeEach(async () => {
    jest.resetAllMocks();

    (
      routeStub.snapshot as unknown as {
        paramMap: ReturnType<typeof convertToParamMap>;
      }
    ).paramMap = convertToParamMap({
      listId: 'AL-1',
      entryId: 'EN-1',
      id: 'AL-1',
    });
    (
      routeStub.snapshot as unknown as {
        queryParamMap: ReturnType<typeof convertToParamMap>;
      }
    ).queryParamMap = convertToParamMap({
      entryId: 'EN-1',
      appListId: 'AL-1',
    });

    mockGetApplicationCodeById = jest.fn();
    mockGetApplicationCodes = jest.fn();
    mockGetApplicationCodeByCodeAndDate = jest.fn();
    mockGetStandardApplicants = jest.fn();
    mockGetStandardApplicantById = jest.fn();
    mockGetApplicationListEntry = jest.fn();
    mockUpdateApplicationListEntry = jest.fn();

    mockGetApplicationListEntry.mockReturnValue(
      of({
        lodgementDate: '2025-11-01',
        applicationCodeId: 100,
        applicationCode: 'APP-100',
        standardApplicantCode: null,
        wording: {
          template: 'At {{Court}} for {{Date}}',
          'substitution-key-constraints': [
            {
              key: 'Court',
              value: 'Court A',
              constraint: { length: 20 },
            },
            {
              key: 'Date',
              value: '2026-04-13',
              constraint: { length: 10 },
            },
          ],
        },
      } as unknown as EntryGetDetailDto),
    );

    mockGetApplicationCodeByCodeAndDate.mockReturnValue(
      of({
        applicationCodeId: 100,
        applicationCode: 'APP-100',
        title: 'Loaded title',
        wording: { template: '' },
        bulkRespondentAllowed: false,
        isFeeDue: false,
        requiresRespondent: false,
        feeReference: undefined,
        startDate: '2025-01-01',
        endDate: null,
      } as ApplicationCodeGetDetailDto),
    );

    mockGetApplicationCodeById.mockReturnValue(
      mockGetApplicationCodeByCodeAndDate({
        code: 'APP-100',
        date: '2025-11-01',
      }),
    );
    mockGetApplicationCodeByCodeAndDate.mockClear();

    mockGetApplicationCodes.mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 100,
        totalElements: 1,
        totalPages: 1,
        elementsOnPage: 1,
        content: [
          {
            applicationCodeId: 100,
            applicationCode: 'APP-100',
            title: 'Loaded title',
            wording: { template: '' },
            isFeeDue: false,
            requiresRespondent: false,
            bulkRespondentAllowed: false,
          },
        ],
      }),
    );

    mockGetStandardApplicants.mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 0,
        totalPages: 0,
        elementsOnPage: 0,
        content: [],
      }),
    );

    mockUpdateApplicationListEntry.mockReturnValue(of({}));

    const codesApiMock = {
      getApplicationCodeById: mockGetApplicationCodeById,
      getApplicationCodes: mockGetApplicationCodes,
      getApplicationCodeByCodeAndDate: mockGetApplicationCodeByCodeAndDate,
    } as unknown as ApplicationCodesApi;

    const entriesApiMock = {
      getApplicationListEntry: mockGetApplicationListEntry,
      updateApplicationListEntry: mockUpdateApplicationListEntry,
    } as unknown as ApplicationListEntriesApi;

    const standardApplicantsApiMock = {
      getStandardApplicants: mockGetStandardApplicants,
      getStandardApplicantById: mockGetStandardApplicantById,
    } as unknown as StandardApplicantsApi;

    await TestBed.configureTestingModule({
      imports: [ApplicationsListEntryDetail],
      providers: [
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: Location, useValue: locationStub },
        { provide: ApplicationCodesApi, useValue: codesApiMock },
        { provide: ApplicationListEntriesApi, useValue: entriesApiMock },
        { provide: StandardApplicantsApi, useValue: standardApplicantsApiMock },
        { provide: ActivatedRoute, useValue: routeStub },
        ApplicationListEntryFormService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ApplicationsListEntryDetail);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  it('shows reference errors only after save and retains them until the next save', () => {
    component.openNotesSection.set(true);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const caseReference =
      element.querySelector<HTMLInputElement>('#caseReference')!;
    const accountReference =
      element.querySelector<HTMLInputElement>('#accountReference')!;
    const edit = (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
    };

    edit(caseReference, 'x'.repeat(300));
    edit(accountReference, 'x'.repeat(300));
    expect(caseReference.hasAttribute('aria-invalid')).toBe(false);
    expect(accountReference.hasAttribute('aria-invalid')).toBe(false);

    edit(caseReference, 'CASE-1');
    expect(caseReference.hasAttribute('aria-invalid')).toBe(false);
    component.onUpdateApplication();
    fixture.detectChanges();
    expect(accountReference.getAttribute('aria-invalid')).toBe('true');
    edit(accountReference, 'ACCOUNT-1');
    edit(caseReference, 'x'.repeat(300));
    expect(accountReference.getAttribute('aria-invalid')).toBe('true');
    expect(caseReference.hasAttribute('aria-invalid')).toBe(false);

    component.onUpdateApplication();
    fixture.detectChanges();
    expect(accountReference.hasAttribute('aria-invalid')).toBe(false);
    expect(caseReference.getAttribute('aria-invalid')).toBe('true');
  });

  it('saves the selected application when the code search query is overlong', () => {
    component.form.controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged('SA-999');
    component.openApplicationCodeSection.set(true);
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    const query = root.querySelector<HTMLInputElement>('#applicationCode')!;
    query.value = '12345678901';
    query.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    component.onUpdateApplication();
    fixture.detectChanges();

    expect(component.vm().summaryErrors).toEqual([]);
    expect(mockUpdateApplicationListEntry).toHaveBeenCalledTimes(1);
    expect(
      mockUpdateApplicationListEntry.mock.calls[0][0].entryUpdateDto,
    ).toEqual(expect.objectContaining({ applicationCode: 'APP-100' }));
    expect(root.querySelector('#applicationCode-error')).toBeNull();
  });

  function prepareCodeSearch(result: ApplicationCodeGetDetailDto): HTMLElement {
    mockGetApplicationCodes.mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 1,
        totalPages: 1,
        elementsOnPage: 1,
        content: [result],
      }),
    );
    component.openApplicationCodeSection.set(true);
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    return root.querySelector<HTMLElement>('app-application-code-search')!;
  }

  it('keeps the save-blocking explanation after adding a replacement for an unavailable linked code', () => {
    const replacement: ApplicationCodeGetDetailDto = {
      ...component.vm().appCodeDetail!,
      applicationCodeId: 200,
      applicationCode: 'APP-200',
    };
    mockGetApplicationCodeById.mockReturnValueOnce(
      throwError(() => ({ status: 404 })),
    );
    component['loadCodesSectionFromEntry'](component.entryDetail!);
    mockGetApplicationCodeById.mockReturnValue(of(replacement));

    const search = prepareCodeSearch(replacement);
    search.querySelector<HTMLButtonElement>('button.govuk-button')!.click();
    fixture.detectChanges();
    const addCode = search.querySelector<HTMLButtonElement>(
      '#codes-table tbody button.govuk-button',
    )!;
    expect(addCode.matches(':disabled')).toBe(false);
    addCode.click();
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    expect(component.vm().appCodeDetail).toEqual(replacement);
    expect(
      root.querySelector('form button[type="submit"]')?.matches(':disabled'),
    ).toBe(true);
    expect(root.querySelector('app-error-summary')?.textContent).toContain(
      'Application code details could not be loaded. You cannot save this application until the details are available.',
    );
  });

  it('keeps keyboard focus in code search after a successful search while the linked-code warning is visible', async () => {
    const selectedCode = component.vm().appCodeDetail!;
    mockGetApplicationCodeById.mockReturnValueOnce(
      throwError(() => ({ status: 404 })),
    );
    component['loadCodesSectionFromEntry'](component.entryDetail!);
    const search = prepareCodeSearch(selectedCode);
    await fixture.whenStable();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    const query = search.querySelector<HTMLInputElement>('#applicationCode')!;
    query.focus();
    expect(document.activeElement).toBe(query);
    query.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    const root: HTMLElement = fixture.nativeElement;
    const summary = root.querySelector<HTMLElement>('app-error-summary')!;
    expect(search.querySelector('#codes-table tbody tr')).not.toBeNull();
    expect(summary.hidden).toBe(false);
    expect(summary.textContent).toContain(
      'Application code details could not be loaded',
    );
    expect(document.activeElement).toBe(query);
  });

  it('clears the inline search error and summary when adding the already-selected code from existing results', () => {
    const selectedCode = component.vm().appCodeDetail!;
    const search = prepareCodeSearch(selectedCode);
    search.querySelector<HTMLButtonElement>('button.govuk-button')!.click();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const query = search.querySelector<HTMLInputElement>('#applicationCode')!;
    query.value = '12345678901';
    query.dispatchEvent(new Event('input', { bubbles: true }));
    search.querySelector<HTMLButtonElement>('button.govuk-button')!.click();
    fixture.detectChanges();

    expect(root.querySelector('app-error-summary')?.textContent).toContain(
      'Application code must be 10 characters or fewer',
    );
    expect(search.querySelector('#applicationCode-error')).not.toBeNull();
    search
      .querySelector<HTMLButtonElement>(
        '#codes-table tbody button.govuk-button',
      )!
      .click();
    fixture.detectChanges();

    expect(query.value).toBe(selectedCode.applicationCode);
    expect(search.querySelector('#applicationCode-error')).toBeNull();
    expect(component.vm().summaryErrors).toEqual([]);
  });

  it.each(['applicant', 'officials'] as const)(
    'focuses the %s confirmation after saving, including repeated saves',
    fakeAsync((section: 'applicant' | 'officials') => {
      component.openApplicantSection.set(true);
      component.openOfficialSection.set(true);
      component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
      fixture.detectChanges();
      const host: HTMLElement = fixture.nativeElement;
      const sectionHost = host.querySelector(`app-${section}-section`)!;
      const trigger = sectionHost.querySelector<HTMLButtonElement>(
        'button.govuk-button',
      )!;
      const save = () =>
        section === 'applicant'
          ? component.onUpdateApplicant()
          : component.onSaveOfficials();

      for (let attempt = 0; attempt < 2; attempt++) {
        trigger.focus();
        save();
        fixture.detectChanges();
        tick();
        const banner = host.querySelector(`#${section}-save-banner`)!;
        expect(banner).not.toBeNull();
        expect(document.activeElement).toBe(banner);
        expect(
          banner
            .closest('.govuk-accordion__section-content')
            ?.hasAttribute('hidden'),
        ).toBe(false);
        expect(host.querySelector('app-success-banner')).toBeNull();
        expect(component.sectionSaveStatus()).toBe('');
        expect(banner.querySelector('.moj-alert__heading')).toBeNull();
        const dismiss = banner.querySelector<HTMLButtonElement>(
          '.moj-alert__dismiss',
        )!;
        expect(dismiss.hidden).toBe(false);
        dismiss.focus();
        dismiss.click();
        fixture.detectChanges();
        expect(host.querySelector(`#${section}-save-banner`)).toBeNull();
        expect(document.activeElement).toBe(trigger);
      }
    }),
  );

  it('announces a delayed section save without taking focus from another section', fakeAsync(() => {
    component.openOfficialSection.set(true);
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    fixture.detectChanges();
    const response = new Subject<unknown>();
    mockUpdateApplicationListEntry.mockReturnValueOnce(response);
    const host: HTMLElement = fixture.nativeElement;
    host
      .querySelector<HTMLButtonElement>('app-officials-section button')!
      .focus();
    component.onSaveOfficials();
    component.openOfficialSection.set(false);
    fixture.detectChanges();
    const other = host.querySelector<HTMLButtonElement>(
      '.govuk-accordion__section-button',
    )!;
    other.focus();
    response.next({});
    response.complete();
    fixture.detectChanges();
    tick();
    expect(document.activeElement).toBe(other);
    expect(component.openOfficialSection()).toBe(false);
    expect(component.sectionSaveStatus()).toContain('Officials updated');
  }));

  it('does not show a section success message when the save fails', fakeAsync(() => {
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      throwError(() => new Error('Save failed')),
    );
    component.onSaveOfficials();
    fixture.detectChanges();
    tick();
    expect(component.sectionConfirmation()).toBeNull();
    expect(component.sectionSaveStatus()).toBe('');
    expect(component.vm().errorFound).toBe(true);
  }));

  it('retains page-level confirmation and focus for a complete application save', async () => {
    // Use valid applicant data: the wording submit effect also rebuilds form
    // errors, so bypassing only runFullSubmitValidation leaves this fixture invalid.
    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged('SA-999');
    component['form'].controls.standardApplicantCode.setValue('SA-999', {
      emitEvent: false,
    });
    fixture.detectChanges();

    component.onUpdateApplication();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(mockUpdateApplicationListEntry).toHaveBeenCalledTimes(1);
    expect(component.vm().summaryErrors).toEqual([]);
    expect(component.sectionConfirmation()).toBeNull();
    expect(component.vm().successBanner).toEqual(
      ENTRY_SUCCESS_MESSAGES.listUpdated,
    );
    const banner = fixture.nativeElement.querySelector(
      'app-success-banner [tabindex="-1"]',
    );
    expect(banner).not.toBeNull();
    expect(document.activeElement).toBe(banner);
  });

  it.each([PaymentStatus.PAID, PaymentStatus.REMITTED])(
    'keeps the code layout but disables its fields and buttons for saved %s, even before a later Due status',
    (paymentStatus) => {
      component.entryDetail = {
        ...component.entryDetail!,
        feeStatuses: [
          { paymentStatus, statusDate: '2025-10-31' },
          { paymentStatus: PaymentStatus.DUE, statusDate: '2025-11-01' },
        ],
      };
      component.openApplicationCodeSection.set(true);
      fixture.detectChanges();

      expect(component.hasBlockingFeeStatuses).toBe(true);
      const codeSearch: HTMLElement = fixture.nativeElement.querySelector(
        'app-application-code-search',
      );
      expect(codeSearch).not.toBeNull();
      expect(codeSearch.querySelector('app-help-details')).toBeNull();
      expect(
        codeSearch.querySelector('#application-code-lock-hint')?.textContent,
      ).toContain(
        'Cannot change the application code because a fee has been paid or remitted for this entry.',
      );
      expect(codeSearch.closest('fieldset')?.disabled).toBe(true);
      expect(
        codeSearch.closest('fieldset')?.getAttribute('aria-describedby'),
      ).toBe('application-code-lock-hint');
      const inputs = codeSearch.querySelectorAll('input');
      const buttons = codeSearch.querySelectorAll('button');
      expect(inputs.length).toBeGreaterThan(0);
      expect(buttons.length).toBeGreaterThan(0);
      [...inputs, ...buttons].forEach((control) => {
        // Inputs inherit fieldset disabling; buttons also need the attribute for GOV.UK styling.
        expect(control.matches(':disabled')).toBe(true);
      });
      buttons.forEach((button) => {
        expect(button.disabled).toBe(true);
        expect(button.hasAttribute('disabled')).toBe(true);
      });
      expect(inputs[0].value).toBe(
        component.form.controls.applicationCode.value,
      );
      mockGetApplicationCodes.mockClear();
      buttons.forEach((button) => button.click());
      expect(mockGetApplicationCodes).not.toHaveBeenCalled();
      expect(fixture.nativeElement.textContent).toContain(
        'Cannot change the application code because a fee has been paid or remitted for this entry.',
      );
      expect(component.applicationCodeSaveDisabled).toBe(false);
    },
  );

  it.each([
    { feeStatuses: null },
    { feeStatuses: [] },
    {
      feeStatuses: [
        { paymentStatus: PaymentStatus.DUE, statusDate: '2025-11-01' },
      ],
    },
    {
      feeStatuses: [
        { paymentStatus: PaymentStatus.UNDERTAKEN, statusDate: '2025-11-01' },
      ],
    },
    {
      feeStatuses: [
        { paymentStatus: PaymentStatus.DUE, statusDate: '2025-11-01' },
        { paymentStatus: PaymentStatus.UNDERTAKEN, statusDate: '2025-11-01' },
      ],
    },
  ])(
    'keeps code search available without blocking saved fee statuses ($feeStatuses), even with unsaved Paid statuses',
    ({ feeStatuses }) => {
      component.entryDetail = {
        ...component.entryDetail!,
        feeStatuses,
      };
      component.form.controls.feeStatuses.setValue([
        { paymentStatus: PaymentStatus.PAID, statusDate: '2025-11-01' },
      ]);
      component.openApplicationCodeSection.set(true);
      fixture.detectChanges();

      expect(component.hasBlockingFeeStatuses).toBe(false);
      const codeSearch: HTMLElement = fixture.nativeElement.querySelector(
        'app-application-code-search',
      );
      expect(codeSearch).not.toBeNull();
      expect(codeSearch.querySelector('app-help-details')).not.toBeNull();
      expect(
        codeSearch.querySelector('#application-code-lock-hint'),
      ).toBeNull();
      expect(codeSearch.closest('fieldset')?.disabled).toBe(false);
      expect(codeSearch.querySelector('input')?.matches(':disabled')).toBe(
        false,
      );
      const searchButtons = [...codeSearch.querySelectorAll('button')].filter(
        (button) =>
          ['Search', 'Clear'].includes(button.textContent?.trim() ?? ''),
      );
      expect(searchButtons).toHaveLength(2);
      // Lodgement-date buttons remain disabled independently of the fee-status lock.
      searchButtons.forEach((button) => {
        expect(button.matches(':disabled')).toBe(false);
      });
      expect(fixture.nativeElement.textContent).not.toContain(
        'Cannot change the application code because a fee has been paid or remitted for this entry.',
      );
    },
  );

  it('does not lock the code before an entry has loaded', () => {
    component.entryDetail = null;
    expect(component.hasBlockingFeeStatuses).toBe(false);
  });

  it('displays the API fee-lock error from a stale edit page', () => {
    component['applyMappedError']({
      status: 400,
      error: {
        type: 'ALE-57',
        detail:
          'Cannot change the application code because a fee has been paid or remitted for this entry.',
      },
    });
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('app-error-summary').textContent,
    ).toContain(
      'Cannot change the application code because a fee has been paid or remitted for this entry.',
    );
  });

  it('shows the fee warning when the saved application code has a newer version', async () => {
    component.entryDetail = {
      ...component.entryDetail!,
      applicationCodeId: 99,
    };

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.newerApplicationCodeVersionExists()).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        'app-civil-fee-section',
      )?.textContent,
    ).toContain('The fee details may have changed in the newer version.');
  });

  it('warns about unsaved changes and supports staying or discarding', async () => {
    await fixture.whenStable();
    expect(component.canLeave()).toBe(true);
    const dialog: HTMLDialogElement =
      fixture.nativeElement.querySelector('dialog');
    dialog.showModal = jest.fn(() => {
      dialog.open = true;
    });
    dialog.close = jest.fn(() => {
      dialog.open = false;
    });
    const notes = component.form.controls.applicationNotes.controls.notes;
    const original = notes.value;
    notes.setValue('Unsaved');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    const answers: boolean[] = [];
    const warning = component.canLeave();
    if (typeof warning === 'boolean') {
      throw new Error('Expected a warning');
    }
    warning.subscribe((leave) => answers.push(leave));
    expect(dialog.open).toBe(true);
    (
      dialog.querySelector(
        '.govuk-button-group .govuk-button',
      ) as HTMLButtonElement
    ).click();
    expect(answers).toEqual([false]);
    expect(notes.value).toBe('Unsaved');
    const secondWarning = component.canLeave();
    if (typeof secondWarning === 'boolean') {
      throw new Error('Expected a warning');
    }
    secondWarning.subscribe((leave) => answers.push(leave));
    (
      dialog.querySelector('.govuk-button--secondary') as HTMLButtonElement
    ).click();
    expect(answers).toEqual([false, true]);
    notes.setValue(original);
    expect(component.canLeave()).toBe(true);
  });

  it('allows payment-reference editing without discarding the entry draft', () => {
    component.form.controls.applicationNotes.controls.notes.setValue('Unsaved');
    const { appListId } = component.vm();
    const entryId =
      TestBed.inject(ActivatedRoute).snapshot.paramMap.get('entryId');
    jest.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({
      extractedUrl: TestBed.inject(Router).parseUrl(
        `/applications-list/${appListId}/update-entry/${entryId}/change-payment-reference?from=applications`,
      ),
    } as ReturnType<Router['currentNavigation']>);
    expect(component.canLeave()).toBe(true);
  });

  it.each(['wording', 'results'])(
    'warns before payment-reference editing discards %s drafts',
    (section) => {
      const unchanged = jest.fn(() => false);
      if (section === 'wording') {
        component['wordingSection'] = {
          hasUnchangedContent: unchanged,
        } as WordingSectionComponent;
      } else {
        component['resultWordingSection'] = {
          hasUnchangedContent: unchanged,
        } as ResultWordingSectionComponent;
      }
      const router = TestBed.inject(Router);
      const entryId =
        TestBed.inject(ActivatedRoute).snapshot.paramMap.get('entryId');
      jest.spyOn(router, 'currentNavigation').mockReturnValue({
        extractedUrl: router.parseUrl(
          `/applications-list/${component.vm().appListId}/update-entry/${entryId}/change-payment-reference?from=applications`,
        ),
      } as ReturnType<Router['currentNavigation']>);
      const dialog: HTMLDialogElement =
        fixture.nativeElement.querySelector('dialog');
      const showModal = jest.fn();
      dialog.showModal = showModal;
      dialog.close = jest.fn();
      const answers: boolean[] = [];
      for (const button of [
        '.govuk-button-group .govuk-button',
        '.govuk-button--secondary',
      ]) {
        const warning = component.canLeave();
        if (typeof warning === 'boolean') {
          throw new Error(
            'Expected a warning for a draft not preserved in the snapshot',
          );
        }
        warning.subscribe((leave) => answers.push(leave));
        (dialog.querySelector(button) as HTMLButtonElement).click();
      }
      expect(answers).toEqual([false, true]);
      expect(showModal).toHaveBeenCalledTimes(2);
      unchanged.mockReturnValue(true);
      expect(component.canLeave()).toBe(true);
    },
  );

  it('clears the warning after a successful save, but not a failed save', () => {
    component.form.controls.applicationNotes.controls.notes.setValue('Edited');
    const dto = component['buildEntryUpdateDto']();
    mockUpdateApplicationListEntry.mockReturnValue(
      throwError(() => new Error('Save failed')),
    );
    component['submitEntryUpdate'](dto, ENTRY_SUCCESS_MESSAGES.listUpdated);
    expect(component['contentIsUnchanged']()).toBe(false);
    mockUpdateApplicationListEntry.mockReturnValue(
      of(component['entryDetail']),
    );
    component['submitEntryUpdate'](dto, ENTRY_SUCCESS_MESSAGES.listUpdated);
    expect(component.canLeave()).toBe(true);
  });

  it.each([
    { existingFees: [] },
    {
      existingFees: [
        { paymentStatus: PaymentStatus.DUE, statusDate: '2026-03-09' },
      ],
    },
  ])(
    'keeps an unadded fee draft unsaved when the fee table is %j',
    ({ existingFees }: { existingFees: FeeStatus[] }) => {
      component.form.controls.feeStatuses.setValue(existingFees);
      component.appListEntryDetailPatch({ isFeeRequired: true });
      fixture.detectChanges();
      const draft = {
        feeStatus: PaymentStatus.PAID,
        feeStatusDate: '2026-03-10',
        paymentRef: 'UNADDED-FEE',
      };
      component.form.patchValue({
        ...draft,
        applicationNotes: { notes: 'Saved note' },
      });
      expect(component['civilFeeSection']?.validateForSubmit()).toEqual([]);

      for (let save = 0; save < 2; save++) {
        const dto = component['buildEntryUpdateDto']();
        expect(dto.feeStatuses).toEqual(existingFees);
        component['submitEntryUpdate'](dto, ENTRY_SUCCESS_MESSAGES.listUpdated);
        expect(component['entryDetail']?.notes).toBe('Saved note');
        expect(component['contentIsUnchanged']()).toBe(false);
      }

      const warning = jest
        .spyOn(component['navigationWarning']!, 'canLeave')
        .mockReturnValue(false);
      expect(component.canLeave()).toBe(false);
      expect(warning).toHaveBeenCalledWith(true);
      warning.mockRestore();
      expect(component.form.getRawValue()).toMatchObject(draft);

      const response = new Subject<unknown>();
      mockUpdateApplicationListEntry.mockReturnValue(response.asObservable());
      component['civilFeeSection']!.onAddFeeDetailsClick();
      expect(
        mockUpdateApplicationListEntry.mock.calls.at(-1)?.[0].entryUpdateDto
          .feeStatuses,
      ).toContainEqual({
        paymentStatus: PaymentStatus.PAID,
        statusDate: draft.feeStatusDate,
        paymentReference: draft.paymentRef,
      });
      expect(component['contentIsUnchanged']()).toBe(false);
      // jsdom lacks structuredClone; these fee rows only need a deep copy.
      const originalClone = globalThis.structuredClone;
      globalThis.structuredClone ??= cloneDeep;
      try {
        response.next({});
      } finally {
        globalThis.structuredClone = originalClone;
      }
      response.complete();
      expect(component.canLeave()).toBe(true);
    },
  );

  it('refreshes the fee draft baseline when the first fee is included in the save', () => {
    component.form.patchValue({
      feeStatus: PaymentStatus.PAID,
      feeStatusDate: '2026-03-10',
      paymentRef: 'FIRST-FEE',
    });
    expect(component.form.controls.feeStatuses.value).toBeNull();
    const dto = component['buildEntryUpdateDto']();
    expect(dto.feeStatuses).toEqual([
      {
        paymentStatus: PaymentStatus.PAID,
        statusDate: '2026-03-10',
        paymentReference: 'FIRST-FEE',
      },
    ]);
    component['submitEntryUpdate'](dto, ENTRY_SUCCESS_MESSAGES.listUpdated);
    expect(component.canLeave()).toBe(true);
  });

  it('shows unchanged content after loading and after reverting an edit', async () => {
    await fixture.whenStable();
    expect(component.hasUnchangedContent()).toBe(true);
    jest
      .spyOn(TestBed.inject(Router), 'url', 'get')
      .mockReturnValue(
        '/applications-list/list-1/update-entry/entry-1?from=applications#civil-fee-section',
      );
    expect(
      component.buildChangePaymentReferenceState()['aleDraftProtection'],
    ).toEqual({
      active: false,
      returnUrl: '/applications-list/list-1/update-entry/entry-1',
    });
    const notes = component.form.controls.applicationNotes.controls.notes;
    const original = notes.value;
    notes.setValue('Changed');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(component.hasUnchangedContent()).toBe(false);
    expect(
      component.buildChangePaymentReferenceState()['aleDraftProtection'],
    ).toEqual({
      active: true,
      returnUrl: '/applications-list/list-1/update-entry/entry-1',
    });
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.app-content-indicator'),
    ).toBeNull();
    notes.setValue(original);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(component.hasUnchangedContent()).toBe(true);
    expect(
      component.buildChangePaymentReferenceState()['aleDraftProtection'],
    ).toEqual({
      active: false,
      returnUrl: '/applications-list/list-1/update-entry/entry-1',
    });
    fixture.detectChanges();
  });

  it.each(['person', 'org'] as const)(
    'restores the saved standard applicant after switching to %s and back',
    async (type) => {
      mockGetStandardApplicantById.mockReturnValue(
        of({
          code: 'SA-123',
          name: 'Saved applicant',
        }),
      );
      mockGetApplicationListEntry.mockReturnValue(
        of({
          ...component['entryDetail']!,
          standardApplicantCode: 'SA-123',
          standardApplicantId: 123,
          applicant: null,
        }),
      );
      const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
      const freshComponent = freshFixture.componentInstance;
      freshFixture.detectChanges();
      await freshFixture.whenStable();
      expect(mockGetStandardApplicantById).toHaveBeenCalledWith({ id: 123 });
      expect(freshComponent.form.controls.applicantType.value).toBe('standard');
      expect(freshComponent.hasUnchangedContent()).toBe(true);
      freshComponent.form.controls.applicantType.setValue(type);
      freshFixture.detectChanges();
      await freshFixture.whenStable();
      expect(freshComponent.hasUnchangedContent()).toBe(false);
      freshComponent.form.controls.applicantType.setValue('standard');
      freshFixture.detectChanges();
      await freshFixture.whenStable();
      expect(freshComponent.selectedStandardApplicantCode).toBe('SA-123');
      expect(freshComponent.form.controls.standardApplicantCode.value).toBe(
        'SA-123',
      );
      expect(freshComponent.hasUnchangedContent()).toBe(true);
      freshComponent.onStandardApplicantCodeChanged('OTHER');
      freshFixture.detectChanges();
      await freshFixture.whenStable();
      expect(freshComponent.hasUnchangedContent()).toBe(false);
      freshFixture.destroy();
    },
  );

  it('treats deselection as no replacement and retains the saved applicant in unrelated saves', async () => {
    mockGetStandardApplicantById.mockReturnValue(
      of({ code: 'SA-123', name: 'Saved applicant' }),
    );
    mockGetApplicationListEntry.mockReturnValue(
      of({
        ...component.entryDetail!,
        standardApplicantCode: 'SA-123',
        standardApplicantId: 123,
        applicant: null,
      }),
    );
    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();
    await freshFixture.whenStable();

    expect(mockGetStandardApplicantById).toHaveBeenCalledWith({ id: 123 });
    freshComponent.onStandardApplicantCodeChanged(null);
    freshFixture.detectChanges();
    await freshFixture.whenStable();
    expect(freshComponent.selectedStandardApplicantCode).toBeNull();
    expect(freshComponent.form.controls.standardApplicantCode.value).toBe(
      'SA-123',
    );
    expect(freshComponent.isUpdateDisabled).toBe(false);
    expect(freshComponent.hasUnchangedContent()).toBe(true);
    expect(freshComponent.canLeave()).toBe(true);

    freshComponent.onStandardApplicantCodeChanged('OTHER');
    freshFixture.detectChanges();
    await freshFixture.whenStable();
    expect(freshComponent.hasUnchangedContent()).toBe(false);
    expect(freshComponent['buildEntryUpdateDto']().standardApplicantCode).toBe(
      'OTHER',
    );
    freshComponent.onStandardApplicantCodeChanged(null);
    freshFixture.detectChanges();
    await freshFixture.whenStable();
    expect(freshComponent.hasUnchangedContent()).toBe(true);

    freshComponent.form.controls.applicationNotes.controls.notes.setValue(
      'Other edit',
    );
    freshFixture.detectChanges();
    await freshFixture.whenStable();
    expect(freshComponent.hasUnchangedContent()).toBe(false);
    const dto = freshComponent['buildEntryUpdateDto']();
    expect(dto.standardApplicantCode).toBe('SA-123');
    mockUpdateApplicationListEntry.mockReturnValue(of({}));
    freshComponent['submitEntryUpdate'](
      dto,
      ENTRY_SUCCESS_MESSAGES.listUpdated,
    );
    expect(
      mockUpdateApplicationListEntry.mock.calls.at(-1)[0].entryUpdateDto
        .standardApplicantCode,
    ).toBe('SA-123');
    expect(freshComponent.canLeave()).toBe(true);

    freshComponent.onStandardApplicantCodeChanged('OTHER');
    freshComponent['submitEntryUpdate'](
      freshComponent['buildEntryUpdateDto'](),
      ENTRY_SUCCESS_MESSAGES.listUpdated,
    );
    freshComponent.onStandardApplicantCodeChanged(null);
    expect(freshComponent.form.controls.standardApplicantCode.value).toBe(
      'OTHER',
    );
    expect(freshComponent.canLeave()).toBe(true);
    freshFixture.destroy();
  });

  it('renders untargeted API errors as text and keeps explicit field links', () => {
    component['appListEntryDetailPatch']({
      errorFound: true,
      summaryErrors: [
        { text: 'Application entry does not exist' },
        { text: 'Enter a lodgement date', href: '#lodgement-date-day' },
      ],
    });
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll(
      'app-error-summary li',
    );
    expect(items[0].textContent).toContain('Application entry does not exist');
    expect(items[0].querySelector('a')).toBeNull();
    expect(items[1].querySelector('a').getAttribute('href')).toBe(
      '#lodgement-date-day',
    );
  });

  it('maps lodgementDate error summary links to the date input day field', () => {
    expect(ERROR_HREFS.lodgementDate).toBe('#lodgement-date-day');
  });

  it('uses applications breadcrumbs and cancel link when opened from Applications', () => {
    locationStub.getState = jest.fn().mockReturnValue({
      appListId: 'AL-1',
      fromApplicationsPage: true,
    });

    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;

    freshFixture.detectChanges();

    expect(freshComponent.breadcrumbs()).toEqual([
      { label: 'Applications', link: '/applications' },
    ]);
    expect(freshComponent.cancelLink()).toEqual(['/applications']);
  });

  it('keeps applications-list breadcrumbs and cancel link by default', () => {
    expect(component.breadcrumbs()).toEqual([
      { label: 'Applications list', link: '/applications-list' },
      {
        label: 'Applications list details',
        link: '/applications-list/AL-1',
      },
    ]);
    expect(component.cancelLink()).toEqual(['/applications-list', 'AL-1']);
  });

  it('ngOnInit loads entry and application code and patches form', () => {
    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;

    freshComponent.ngOnInit();

    const raw = freshComponent['form'].getRawValue();

    expect(raw.lodgementDate).toBe('2025-11-01');
    expect(freshComponent['form'].controls.applicationCode.value).toBe(
      'APP-100',
    );
    expect(freshComponent['form'].controls.applicationTitle?.value).toBe(
      'Loaded title',
    );

    expect(mockGetApplicationListEntry).toHaveBeenCalledWith(
      { listId: 'AL-1', entryId: 'EN-1' },
      'body',
      false,
      expect.objectContaining({ transferCache: true }),
    );

    expect(mockGetApplicationCodeById).toHaveBeenCalledWith(
      { id: 100 },
      'body',
      false,
      expect.objectContaining({ transferCache: true }),
    );
  });

  it('uses entry fees on initial load, then uses code fees after a code selection', () => {
    mockGetApplicationListEntry.mockReturnValue(
      of({
        ...component.entryDetail,
        fees: [
          {
            offsite: true,
            reference: 'OFF-ENTRY',
            description: 'Entry offsite fee',
            value: 30,
          },
          {
            offsite: false,
            reference: 'MAIN-ENTRY',
            description: 'Entry main fee',
            value: 11,
          },
        ],
      } as EntryGetDetailDto),
    );
    mockGetApplicationCodeById.mockReturnValue(
      of({
        ...component.vm().appCodeDetail,
        feeReference: 'MAIN-CODE',
        feeAmount: { value: 1000, currency: 'GBP' },
      } as ApplicationCodeGetDetailDto),
    );

    component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);

    expect(component.feeMeta).toEqual({
      feeReference: 'MAIN-ENTRY',
      feeDescription: 'Entry main fee',
      feeAmount: { value: 1100, currency: 'GBP' },
      offsiteFeeReference: 'OFF-ENTRY',
      offsiteFeeDescription: 'Entry offsite fee',
      offsiteFeeAmount: { value: 3000, currency: 'GBP' },
    });
    expect(
      civilFeeUtils.buildCivilFeeSummary(component.feeMeta!, true),
    ).toContainEqual({ key: 'Total fee amount', value: '£41.00' });
    expect(component.feeSectionDetailsDiffer()).toBe(true);

    mockGetApplicationCodeByCodeAndDate.mockReturnValue(
      of({
        ...component.vm().appCodeDetail,
        feeReference: 'NEW-CODE',
        feeDescription: 'New code fee',
        feeAmount: { value: 4000, currency: 'GBP' },
      } as ApplicationCodeGetDetailDto),
    );
    component.onCodeSelected({ code: 'APP-200', date: '2025-11-01' });

    expect(component.feeMeta?.feeReference).toBe('NEW-CODE');
    expect(component.feeMeta?.feeAmount).toEqual({
      value: 4000,
      currency: 'GBP',
    });
    expect(component.feeSectionDetailsDiffer()).toBe(false);
  });

  it.each([
    { linkedAmount: 2500, showAlert: true },
    { linkedAmount: 2050, showAlert: false },
  ])(
    'sets fee alert visibility to $showAlert for a linked off-site amount of $linkedAmount pence',
    ({ linkedAmount, showAlert }) => {
      mockGetApplicationListEntry.mockReturnValue(
        of({
          ...component.entryDetail,
          hasOffsiteFee: true,
          fees: [
            { reference: 'MAIN', value: 75 },
            { reference: 'OFFSITE', value: 20.5, offsite: true },
          ],
        } as EntryGetDetailDto),
      );
      mockGetApplicationCodeById.mockReturnValue(
        of({
          ...component.vm().appCodeDetail,
          isFeeDue: true,
          feeReference: 'MAIN',
          feeAmount: { value: 7500 },
          offsiteFeeReference: 'OFFSITE',
          offsiteFeeAmount: { value: linkedAmount },
        } as ApplicationCodeGetDetailDto),
      );

      component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);
      component.openCivilFeeSection.set(true);
      fixture.detectChanges();

      const page = fixture.nativeElement as HTMLElement;
      const hasFeeDifferenceAlert = Array.from(
        page.querySelectorAll('app-alert'),
      ).some((alert) =>
        alert.textContent?.includes(
          'The saved fee reference details shown here may have been removed or a new version exists.',
        ),
      );
      expect(hasFeeDifferenceAlert).toBe(showAlert);
      expect(page.querySelector('#civil-fee-section')?.textContent).toContain(
        '£20.50',
      );
    },
  );

  it.each([null, undefined])(
    'uses application-code fee metadata when entry fees are %s',
    (fees) => {
      mockGetApplicationListEntry.mockReturnValue(
        of({ ...component.entryDetail, fees } as EntryGetDetailDto),
      );
      mockGetApplicationCodeById.mockReturnValue(
        of({
          ...component.vm().appCodeDetail,
          feeReference: 'CODE-FEE',
          feeAmount: { value: 1500, currency: 'GBP' },
        } as ApplicationCodeGetDetailDto),
      );

      component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);

      expect(component.feeMeta?.feeReference).toBe('CODE-FEE');
      expect(component.feeMeta?.feeAmount).toEqual({
        value: 1500,
        currency: 'GBP',
      });
    },
  );

  it('falls back to application-code fees when the entry fee list is empty', () => {
    mockGetApplicationListEntry.mockReturnValue(
      of({ ...component.entryDetail, fees: [] } as EntryGetDetailDto),
    );
    mockGetApplicationCodeById.mockReturnValue(
      of({
        ...component.vm().appCodeDetail,
        feeReference: 'CODE-FEE',
      } as ApplicationCodeGetDetailDto),
    );
    mockGetApplicationCodeById.mockClear();

    component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);

    expect(mockGetApplicationCodeById).toHaveBeenCalledTimes(1);
    expect(component.feeMeta?.feeReference).toBe('CODE-FEE');
    expect(component.feeMeta?.offsiteFeeReference).toBeNull();
  });

  it('maps a single entry fee and leaves offsite metadata empty', () => {
    mockGetApplicationListEntry.mockReturnValue(
      of({
        ...component.entryDetail,
        fees: [{ reference: 'MAIN-ENTRY', description: 'Entry fee', value: 0 }],
      } as EntryGetDetailDto),
    );

    component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);

    expect(component.feeMeta).toEqual({
      feeReference: 'MAIN-ENTRY',
      feeDescription: 'Entry fee',
      feeAmount: { value: 0, currency: 'GBP' },
      offsiteFeeReference: null,
      offsiteFeeDescription: null,
      offsiteFeeAmount: null,
    });
  });

  it('uses the linked historical record even when code/date resolves a newer duplicate', () => {
    const linked = {
      applicationCode: 'APP-100',
      title: 'Historical linked title',
      startDate: '2025-01-01',
      endDate: '2025-02-01',
      wording: { template: 'Historical wording' },
      isFeeDue: true,
      requiresRespondent: true,
      bulkRespondentAllowed: true,
      feeReference: 'HIST',
      feeDescription: 'Historical fee',
      feeAmount: '12.00',
      offsiteFeeReference: 'OFF',
      offsiteFeeDescription: 'Historical offsite fee',
      offsiteFeeAmount: '3.00',
    } as ApplicationCodeGetDetailDto;
    mockGetApplicationCodeById.mockReturnValue(of(linked));
    mockGetApplicationCodeByCodeAndDate.mockReturnValue(
      of({
        ...linked,
        title: 'New duplicate title',
        endDate: null,
        isFeeDue: false,
      }),
    );
    mockGetApplicationCodeByCodeAndDate.mockClear();
    component['loadCodesSectionFromEntry'](component['entryDetail']!);

    expect(mockGetApplicationCodeById).toHaveBeenLastCalledWith(
      { id: 100 },
      'body',
      false,
      expect.objectContaining({ transferCache: true }),
    );
    expect(mockGetApplicationCodeByCodeAndDate).not.toHaveBeenCalled();
    expect(component['form'].controls.applicationTitle.value).toBe(
      linked.title,
    );
    expect(component.vm().appCodeDetail).toEqual(linked);
    expect(component.vm().isFeeRequired).toBe(true);
    expect(component.vm().bulkApplicationsAllowed).toBe(true);
    expect(component.feeMeta).toEqual({
      feeReference: 'HIST',
      feeDescription: 'Historical fee',
      feeAmount: '12.00',
      offsiteFeeReference: 'OFF',
      offsiteFeeDescription: 'Historical offsite fee',
      offsiteFeeAmount: '3.00',
    });
  });

  it.each([404, 500])(
    'blocks all saves and clears stale metadata after exact-ID retrieval fails (%s)',
    (status) => {
      mockGetApplicationCodeById.mockReturnValue(
        throwError(() => ({ status })),
      );
      mockGetApplicationCodeByCodeAndDate.mockClear();
      component['loadCodesSectionFromEntry'](component['entryDetail']!);

      expect(component.vm().errorFound).toBe(true);
      expect(component.vm().summaryErrors[0].text).toContain(
        'Application code details could not be loaded',
      );
      expect(component.vm().appCodeDetail).toBeNull();
      expect(component.feeMeta).toBeNull();
      expect(component['form'].controls.applicationTitle.value).toBe('');
      expect(mockGetApplicationCodeByCodeAndDate).not.toHaveBeenCalled();
      component.onUpdateApplication();
      component.onUpdateApplicant();
      component.onSaveOfficials();
      component.onOffsiteFeeChanged(true);
      component.onAddFeeDetails({
        paymentStatus: 'Paid',
      } as unknown as AddFeeDetailsPayload);
      expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
      expect(component.savedApplicationCodeLoaded()).toBe(false);
      expect(component.applicationCodeSaveDisabled).toBe(true);
    },
  );

  it('reports a missing saved ID without falling back to code/date', () => {
    mockGetApplicationCodeById.mockClear();
    mockGetApplicationCodeByCodeAndDate.mockClear();
    const entry = { ...component['entryDetail']! };
    Reflect.deleteProperty(entry, 'applicationCodeId');
    component['loadCodesSectionFromEntry'](entry);
    expect(mockGetApplicationCodeById).not.toHaveBeenCalled();
    expect(mockGetApplicationCodeByCodeAndDate).not.toHaveBeenCalled();
    expect(component.vm().errorFound).toBe(true);
    expect(component.savedApplicationCodeLoaded()).toBe(false);
    expect(component.applicationCodeSaveDisabled).toBe(true);
    component.onUpdateApplication();
    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
  });

  it('treats entry retrieval failure as fatal and skips linked code retrieval', () => {
    mockGetApplicationListEntry.mockReturnValue(
      throwError(() => ({ status: 500 })),
    );
    mockGetApplicationCodeById.mockClear();

    component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);

    expect(component.vm().errorFound).toBe(true);
    expect(component.submitAttempt()).toBeGreaterThan(0);
    expect(mockGetApplicationCodeById).not.toHaveBeenCalled();
  });

  it('allows validation after clearing the code without saving an empty selection', () => {
    component.onCodeSelected({ code: '', date: '2025-11-01' });
    expect(component.applicationCodeSaveDisabled).toBe(false);

    component.onUpdateApplication();

    expect(component.vm().formSubmitted).toBe(true);
    expect(component.vm().errorFound).toBe(true);
    expect(
      component['form'].controls.applicationCode.hasError('required'),
    ).toBe(true);
    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
  });

  it('blocks saving while the linked record is loading', () => {
    const response = new Subject<ApplicationCodeGetDetailDto>();
    mockGetApplicationCodeById.mockReturnValue(response);
    component['loadCodesSectionFromEntry'](component['entryDetail']!);
    component.onUpdateApplication();
    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
    expect(component.savedApplicationCodeLoaded()).toBe(false);
    expect(component.applicationCodeSaveDisabled).toBe(true);
  });

  it('preserves the saved association when updating unrelated entry details', () => {
    const originalId = component['entryDetail']!.applicationCodeId;
    const dto = component['buildEntryUpdateDto']();
    component['submitEntryUpdate'](dto, ENTRY_SUCCESS_MESSAGES.listUpdated);
    expect(mockUpdateApplicationListEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        entryUpdateDto: expect.objectContaining({ applicationCode: 'APP-100' }),
      }),
      'body',
      false,
      expect.anything(),
    );
    expect(component['entryDetail']!.applicationCodeId).toBe(originalId);
    mockGetApplicationCodeById.mockClear();
    component['loadCodesSectionFromEntry'](component['entryDetail']!);
    expect(mockGetApplicationCodeById).toHaveBeenCalledWith(
      { id: originalId },
      'body',
      false,
      expect.anything(),
    );
  });

  it('waits for exact-ID retrieval before saving a returned payment reference', () => {
    const response = new Subject<ApplicationCodeGetDetailDto>();
    mockGetApplicationCodeById.mockReturnValue(response);
    const freshComponent = component;
    const applyReturn = jest.spyOn(
      freshComponent as unknown as {
        applyPaymentRefReturn: (rowId: string, reference: string) => void;
      },
      'applyPaymentRefReturn',
    );
    freshComponent['loadEntryAndPatchForm'](
      'AL-1',
      'EN-1',
      { updatedRowId: 'ROW-1', newPaymentReference: 'UPDATED' },
      {
        entryDetailSnapshot:
          component.buildChangePaymentReferenceState()['entryDetailSnapshot'],
      } as routingStateUtil.EntryDetailNavState,
    );
    expect(applyReturn).not.toHaveBeenCalled();
    response.error({ status: 404 });
    expect(applyReturn).not.toHaveBeenCalled();
    expect(freshComponent.vm().errorFound).toBe(true);
    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
  });

  it('refreshes saved-code metadata instead of restoring stale navigation metadata', () => {
    const snapshot = component.buildChangePaymentReferenceState()[
      'entryDetailSnapshot'
    ] as routingStateUtil.EntryDetailSnapshot;
    const freshDetail = {
      ...component.vm().appCodeDetail!,
      title: 'Exact linked title',
    };
    mockGetApplicationCodeById.mockReturnValue(of(freshDetail));
    component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, {
      entryDetailSnapshot: snapshot,
    });
    expect(component.vm().appCodeDetail).toEqual(freshDetail);
    expect(component['form'].controls.applicationTitle.value).toBe(
      'Exact linked title',
    );
  });

  it('does not load entry data during server-side rendering', () => {
    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;
    (freshComponent as unknown as { platformId: object }).platformId = 'server';
    mockGetApplicationListEntry.mockClear();
    mockGetApplicationCodeByCodeAndDate.mockClear();

    freshComponent.ngOnInit();

    expect(mockGetApplicationListEntry).not.toHaveBeenCalled();
    expect(mockGetApplicationCodeByCodeAndDate).not.toHaveBeenCalled();
    expect(freshComponent.breadcrumbs()).toEqual([
      { label: 'Applications list', link: '/applications-list' },
      {
        label: 'Applications list details',
        link: '/applications-list/AL-1',
      },
    ]);
  });

  it('hydrates codes section on init: patches lodgementDate, applicationCode, and resolves applicationTitle', () => {
    const raw = component['form'].getRawValue();

    expect(raw.lodgementDate).toBe('2025-11-01');
    expect(component['form'].controls.applicationCode.value).toBe('APP-100');
    expect(component['form'].controls.applicationTitle?.value).toBe(
      'Loaded title',
    );

    expect(mockGetApplicationListEntry).toHaveBeenCalledWith(
      { listId: 'AL-1', entryId: 'EN-1' },
      'body',
      false,
      expect.objectContaining({ transferCache: true }),
    );

    expect(mockGetApplicationCodeById).toHaveBeenCalledWith(
      { id: 100 },
      'body',
      false,
      expect.objectContaining({ transferCache: true }),
    );
  });

  it('hydrates wordingFields from entry wording on init', () => {
    expect(component['form'].controls.wordingFields.value).toEqual([
      { key: 'Court', value: 'Court A' },
      { key: 'Date', value: '2026-04-13' },
    ]);
  });

  it('hydrates saved standard applicant name using the saved ID', () => {
    mockGetApplicationListEntry.mockReturnValueOnce(
      of({
        lodgementDate: '2025-11-01T12:34:56Z',
        applicationCodeId: 100,
        applicationCode: 'APP-100',
        standardApplicantCode: 'SA-123',
        standardApplicantId: 123,
      } as unknown as EntryGetDetailDto),
    );
    mockGetStandardApplicantById.mockReturnValueOnce(
      of({
        code: 'SA-123',
        name: ' Exact Applicant Name ',
        startDate: '2025-01-01',
        endDate: null,
      }),
    );

    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;

    freshFixture.detectChanges();

    expect(mockGetStandardApplicantById).toHaveBeenCalledWith({ id: 123 });
    expect(mockGetApplicationCodeById).toHaveBeenCalledWith(
      { id: 100 },
      'body',
      false,
      expect.objectContaining({ transferCache: true }),
    );
    expect(freshComponent.savedStandardApplicantName).toBe(
      'Exact Applicant Name',
    );
    expect(freshComponent.savedStandardApplicantCode).toBe('SA-123');
    expect(freshComponent.savedStandardApplicantId).toBe(123);
    expect(freshComponent.savedStandardApplicantDetailsUnavailable).toBe(false);
  });

  it('hydrates saved standard applicant name from applicant details when top-level name is absent', () => {
    mockGetApplicationListEntry.mockReturnValueOnce(
      of({
        lodgementDate: '2025-11-01T12:34:56Z',
        applicationCodeId: 100,
        applicationCode: 'APP-100',
        standardApplicantCode: 'SA-123',
        standardApplicantId: 123,
      } as unknown as EntryGetDetailDto),
    );
    mockGetStandardApplicantById.mockReturnValueOnce(
      of({
        code: 'SA-123',
        applicant: {
          organisation: {
            name: 'Fallback Organisation Name',
            contactDetails: {},
          },
        },
        startDate: '2025-01-01',
        endDate: null,
      } as unknown as StandardApplicantGetDetailDto),
    );

    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;

    freshFixture.detectChanges();

    expect(mockGetStandardApplicantById).toHaveBeenCalledWith({ id: 123 });
    expect(freshComponent.savedStandardApplicantName).toBe(
      'Fallback Organisation Name',
    );
    expect(freshComponent.savedStandardApplicantDetailsUnavailable).toBe(false);
  });

  it('marks saved applicant details unavailable when the response has no usable name', () => {
    mockGetApplicationListEntry.mockReturnValueOnce(
      of({
        lodgementDate: '2025-11-01',
        applicationCodeId: 100,
        applicationCode: 'APP-100',
        standardApplicantCode: 'SA-123',
        standardApplicantId: 123,
      } as unknown as EntryGetDetailDto),
    );
    mockGetStandardApplicantById.mockReturnValueOnce(
      of({
        code: 'SA-123',
        name: '   ',
        startDate: '2025-01-01',
        endDate: null,
      }),
    );

    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;

    freshFixture.detectChanges();

    expect(freshComponent.savedStandardApplicantCode).toBe('SA-123');
    expect(freshComponent.savedStandardApplicantName).toBeNull();
    expect(freshComponent.savedStandardApplicantDetailsUnavailable).toBe(true);
  });

  it('builds the pending saved applicant summary from the response code and name', () => {
    component['saveStandardApplicantDetailsFromResponse']({
      code: ' SA-456 ',
      name: ' Applicant Name ',
      startDate: '2025-01-01',
      endDate: null,
    });

    expect(component.savedStandardApplicantName).toBe('Applicant Name');
    expect(component.savedStandardApplicantDetailsUnavailable).toBe(false);
    expect(component['pendingStandardApplicantSummary']).toEqual({
      code: 'SA-456',
      name: 'Applicant Name',
    });
  });

  it('uses the organisation name in the pending summary when the response name is blank', () => {
    component['saveStandardApplicantDetailsFromResponse']({
      code: 'SA-456',
      name: ' ',
      applicant: {
        organisation: {
          name: 'Fallback Organisation Name',
          contactDetails: {},
        },
      },
      startDate: '2025-01-01',
      endDate: null,
    });

    expect(component.savedStandardApplicantName).toBe(
      'Fallback Organisation Name',
    );
    expect(component['pendingStandardApplicantSummary']).toEqual({
      code: 'SA-456',
      name: 'Fallback Organisation Name',
    });
  });

  it('clears the pending summary when the response has no usable name', () => {
    component['saveStandardApplicantDetailsFromResponse']({
      code: 'SA-456',
      name: ' ',
      startDate: '2025-01-01',
      endDate: null,
    });

    expect(component.savedStandardApplicantName).toBeNull();
    expect(component.savedStandardApplicantDetailsUnavailable).toBe(true);
    expect(component['pendingStandardApplicantSummary']).toBeNull();
  });

  it.each([undefined, null])(
    'skips saved applicant lookup when the ID is %s',
    (standardApplicantId) => {
      mockGetApplicationListEntry.mockReturnValueOnce(
        of({
          lodgementDate: '2025-11-01',
          applicationCode: 'APP-100',
          standardApplicantCode: 'SA-123',
          standardApplicantId,
        } as unknown as EntryGetDetailDto),
      );

      const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
      const freshComponent = freshFixture.componentInstance;

      freshFixture.detectChanges();

      expect(mockGetStandardApplicantById).not.toHaveBeenCalled();
      expect(freshComponent.savedStandardApplicantId).toBeNull();
      expect(freshComponent.savedStandardApplicantCode).toBe('SA-123');
      expect(freshComponent.savedStandardApplicantName).toBeNull();
      expect(freshComponent.savedStandardApplicantDetailsUnavailable).toBe(
        false,
      );
    },
  );

  it('keeps the saved code and appends the lookup error to existing summary errors', () => {
    mockGetApplicationListEntry.mockReturnValueOnce(
      of({
        lodgementDate: '2025-11-01T12:34:56Z',
        applicationCode: 'APP-100',
        standardApplicantCode: 'SA-404',
        standardApplicantId: 404,
      } as unknown as EntryGetDetailDto),
    );
    const applicantResponse = new Subject<StandardApplicantGetDetailDto>();
    mockGetStandardApplicantById.mockReturnValueOnce(applicantResponse);

    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;

    freshFixture.detectChanges();

    freshComponent['appListEntryDetailPatch']({
      errorFound: true,
      summaryErrors: [{ text: 'Existing entry error' }],
    });
    applicantResponse.error({ detail: 'Applicant not found' });

    expect(mockGetStandardApplicantById).toHaveBeenCalledWith({ id: 404 });
    expect(freshComponent.savedStandardApplicantCode).toBe('SA-404');
    expect(freshComponent.savedStandardApplicantName).toBeNull();
    expect(freshComponent.savedStandardApplicantDetailsUnavailable).toBe(true);
    expect(freshComponent['appListEntryDetailState']().errorFound).toBe(true);
    expect(freshComponent['appListEntryDetailState']().summaryErrors).toEqual([
      { text: 'Existing entry error' },
      { text: 'Applicant not found' },
    ]);
  });

  it('includes relayed standard applicant search errors in the parent summary', () => {
    component['form'].patchValue({ applicantType: 'standard' });
    (
      component as unknown as {
        appListEntryDetailPatch: (patch: Record<string, unknown>) => void;
      }
    ).appListEntryDetailPatch({ formSubmitted: true });

    component.onChildErrors('applicant', [
      {
        id: 'standard-applicant-code',
        text: 'Code must be 10 characters or fewer',
        href: '#standard-applicant-code',
      },
    ]);

    expect(component.applicantErrorItems).toEqual([
      {
        id: 'standard-applicant-code',
        text: 'Code must be 10 characters or fewer',
        href: '#standard-applicant-code',
      },
    ]);
    expect(component['appListEntryDetailState']().summaryErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'standard-applicant-code',
          text: 'Code must be 10 characters or fewer',
        }),
      ]),
    );
  });

  it('includes relayed application code search errors in the parent summary', () => {
    component.onChildErrors('codes', [
      {
        id: 'code',
        text: 'Application code must be 10 characters or fewer',
        href: '#applicationCode',
      },
    ]);

    expect(component['appListEntryDetailState']().summaryErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'code',
          text: 'Application code must be 10 characters or fewer',
        }),
      ]),
    );
  });

  it('promotes wording child errors into the parent summary and clears the applied banner', () => {
    component.wordingAppliedBannerVisible.set(true);

    component.onChildErrors('wording', [
      {
        id: 'Court',
        text: 'Enter a value for “Court” in the wording section',
        href: '#Court',
      },
    ]);

    expect(component.wordingAppliedBannerVisible()).toBe(false);
    expect(component['appListEntryDetailState']().summaryErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'Court',
          text: 'Enter a value for “Court” in the wording section',
        }),
      ]),
    );
    expect(component['appListEntryDetailState']().errorFound).toBe(true);
  });

  it('isUpdateDisabled true when entryDetail is not set', () => {
    component['entryDetail'] = null;

    expect(component.isUpdateDisabled).toBe(true);
  });

  it('isUpdateDisabled for standard applicant requires selectedStandardApplicantCode (uses full EntryGetDetailDto shape)', () => {
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };

    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged(null);
    expect(component.isUpdateDisabled).toBe(true);

    component.onStandardApplicantCodeChanged('SA-123');
    component['form'].controls.standardApplicantCode.setValue('SA-123', {
      emitEvent: false,
    });
    expect(component.isUpdateDisabled).toBe(false);
  });

  it('submitEntryUpdate sets errorFound + summaryErrors when entryDetail is missing (EntryUpdateDto-aware)', () => {
    component['entryDetail'] = null;

    const dummyDto = {
      applicationCode: 'APP-1',
      lodgementDate: '2026-01-01',
    };

    const dummyBanner = {
      heading: 'X',
      body: 'Y',
    };

    component['submitEntryUpdate'](dummyDto, dummyBanner);

    const state = component['appListEntryDetailState']();
    expect(state.errorFound).toBe(true);
    expect(Array.isArray(state.summaryErrors)).toBe(true);
    expect(state.summaryErrors.length).toBeGreaterThan(0);

    const found = state.summaryErrors.some((s) =>
      /Entry is not loaded/i.test(s.text),
    );
    expect(found).toBe(true);
  });

  it('keeps the complete-application save disabled until the entry update completes', () => {
    const response = new Subject<unknown>();
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };
    component['appListEntryDetailPatch']({ appListId: 'AL-1' });
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    component['buildEntryUpdateDto'] = jest.fn().mockReturnValue({});
    mockUpdateApplicationListEntry.mockReturnValueOnce(response);

    component.onUpdateApplication();

    expect(component.disableSaveCompleteAppBtn()).toBe(true);
    expect(component.disableOfficialButton()).toBe(true);

    response.next({});

    expect(component.disableSaveCompleteAppBtn()).toBe(false);
    expect(component.disableOfficialButton()).toBe(false);
  });

  it('re-enables the complete-application save when the entry update fails', () => {
    const response = new Subject<unknown>();
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };
    component['appListEntryDetailPatch']({ appListId: 'AL-1' });
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    component['buildEntryUpdateDto'] = jest.fn().mockReturnValue({});
    mockUpdateApplicationListEntry.mockReturnValueOnce(response);

    component.onUpdateApplication();
    expect(component.disableSaveCompleteAppBtn()).toBe(true);
    expect(component.disableOfficialButton()).toBe(true);

    response.error(new Error('Save failed'));

    expect(component.disableSaveCompleteAppBtn()).toBe(false);
    expect(component.disableOfficialButton()).toBe(false);
  });

  it('runFullSubmitValidation returns true and sets errorFound when person name fields blank', () => {
    component['form'].controls.applicantType.setValue('person');

    const personForm = component.personGroup;
    const base = personForm.getRawValue();
    personForm.reset(
      { ...base, firstName: '', middleNames: '', surname: '' },
      { emitEvent: false },
    );

    const result = component['runFullSubmitValidation']();

    expect(result).toBe(true);
    expect(component['appListEntryDetailState']().errorFound).toBe(true);
  });

  it('runFullSubmitValidation includes civil fee child validation errors', () => {
    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged('SA-123');
    component['form'].controls.standardApplicantCode.setValue('SA-123', {
      emitEvent: false,
    });

    (component as never)['wordingSection'] = {
      validateForSubmit: () => [],
    } as never;
    (component as never)['civilFeeSection'] = {
      validateForSubmit: () => [
        { id: 'feeStatus', text: 'Select a fee status' },
      ],
    } as never;

    const result = component['runFullSubmitValidation']();

    expect(result).toBe(true);
    expect(component['appListEntryDetailState']().errorFound).toBe(true);
    expect(component['appListEntryDetailState']().summaryErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'feeStatus',
          text: 'Select a fee status',
        }),
      ]),
    );
  });

  it('persistHasOffsiteFee keeps isolated fee saves scoped to current app code only', () => {
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      notes: 'persisted note',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };

    component['appListEntryDetailPatch']({ appListId: 'AL-1' });
    component['form'].controls.applicationCode.setValue('APP-200', {
      emitEvent: false,
    });
    component['form'].controls.applicationNotes.controls.notes.setValue(
      'draft note',
      { emitEvent: false },
    );

    mockUpdateApplicationListEntry.mockClear();
    mockUpdateApplicationListEntry.mockReturnValueOnce(of({}));

    component['form'].controls.hasOffsiteFee.setValue(false, {
      emitEvent: false,
    });

    component['persistHasOffsiteFee'](true, false);

    expect(mockUpdateApplicationListEntry).toHaveBeenCalledTimes(1);
    const callArgs = mockUpdateApplicationListEntry.mock.calls[0];
    const params = callArgs[0];

    expect(params.listId).toBe('AL-1');
    expect(params.entryId).toBe('EN-1');
    expect(params.entryUpdateDto).toBeDefined();
    expect(params.entryUpdateDto.applicationCode).toBe('APP-200');
    expect(params.entryUpdateDto.notes).toBe('persisted note');
    expect(params.entryUpdateDto.hasOffsiteFee).toBe(true);

    expect(component['persistedHasOffsiteFee']).toBe(true);
    expect(component['form'].controls.hasOffsiteFee.pristine).toBe(true);

    const state = component['appListEntryDetailState']();
    expect(state.successBanner).toBeNull();
    expect(component.sectionConfirmation()?.section).toBe('fees');
  });

  it('onRemoveResult shows local confirmation when removeResult succeeds', () => {
    component['appListEntryDetailPatch']({ appListId: 'AL-1' });

    const removeSpy = jest
      .spyOn(component.resultsFacade, 'removeResult')
      .mockImplementation((listId, entryId, resultId, onSuccess) => {
        if (onSuccess) {
          onSuccess();
        }
      });

    component.onRemoveResult('R-1');

    expect(removeSpy).toHaveBeenCalledTimes(1);

    const [listId, entryId, resultId] = removeSpy.mock.calls[0];
    expect(listId).toBe('AL-1');
    expect(entryId).toBe('EN-1');
    expect(resultId).toBe('R-1');

    const state = component['appListEntryDetailState']();
    expect(state.successBanner).toBeNull();
    expect(component.sectionConfirmation()).toEqual({
      section: 'results',
      message: ENTRY_SUCCESS_MESSAGES.resultRemoved,
    });

    removeSpy.mockRestore();
  });

  it('onRemoveResult calls applyMappedError when removeResult errors', () => {
    component['appListEntryDetailPatch']({ appListId: 'AL-1' });

    const error = new Error('boom');

    component['applyMappedError'] = jest.fn();

    const removeSpy = jest
      .spyOn(component.resultsFacade, 'removeResult')
      .mockImplementation(
        (_listId, _entryId, _resultId, _onSuccess, onError) => {
          if (onError) {
            onError(error);
          }
        },
      );

    component.onRemoveResult('R-1');

    const calls = (component['applyMappedError'] as jest.Mock).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe(error);

    removeSpy.mockRestore();
  });

  it('onOffsiteFeeChanged does nothing when value has not changed', () => {
    component['persistedHasOffsiteFee'] = true;

    const spy = jest.spyOn(component as never, 'persistHasOffsiteFee');

    component.onOffsiteFeeChanged(true);

    expect(spy).not.toHaveBeenCalled();
  });

  it('onOffsiteFeeChanged calls persistHasOffsiteFee when value changes', () => {
    component['persistedHasOffsiteFee'] = false;

    const spy = jest.spyOn(component as never, 'persistHasOffsiteFee');

    component.onOffsiteFeeChanged(true);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(true, false);
  });

  it('shows the offsite fee after enabling it on an entry loaded with only a main fee', () => {
    mockGetApplicationListEntry.mockReturnValue(
      of({
        ...component.entryDetail,
        hasOffsiteFee: false,
        fees: [{ reference: 'MAIN', description: 'Main fee', value: 11 }],
      } as EntryGetDetailDto),
    );
    mockGetApplicationCodeById.mockReturnValue(
      of({
        ...component.vm().appCodeDetail,
        isFeeDue: true,
        offsiteFeeReference: 'OFF',
        offsiteFeeDescription: 'Offsite fee',
        offsiteFeeAmount: { value: 3000, currency: 'GBP' },
      } as ApplicationCodeGetDetailDto),
    );
    component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);

    expect(component.feeMeta?.offsiteFeeAmount).toBeNull();
    component.form.controls.hasOffsiteFee.setValue(true);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      of({ hasOffsiteFee: true }),
    );

    component.onOffsiteFeeChanged(true);

    expect(component.feeMeta?.offsiteFeeReference).toBe('OFF');
    expect(component.feeMeta?.offsiteFeeAmount).toEqual({
      value: 3000,
      currency: 'GBP',
    });
    expect(
      civilFeeUtils.buildCivilFeeSummary(component.feeMeta!, true),
    ).toContainEqual({ key: 'Total fee amount', value: '£41.00' });

    component.form.controls.hasOffsiteFee.setValue(false);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      of({ hasOffsiteFee: false }),
    );
    component.onOffsiteFeeChanged(false);

    expect(component.feeMeta?.offsiteFeeAmount).toBeNull();
  });

  it('uses the saved offsite fee details when the toggle response includes them', () => {
    component.feeMeta = {
      feeReference: 'MAIN',
      feeAmount: { value: 1100, currency: 'GBP' },
      offsiteFeeAmount: null,
    };
    component.form.controls.hasOffsiteFee.setValue(true);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      of({
        hasOffsiteFee: true,
        fees: [
          { offsite: false, reference: 'MAIN', value: 11 },
          {
            offsite: true,
            reference: 'OFF-SAVED',
            description: 'Saved offsite fee',
            value: 30,
          },
        ],
      }),
    );

    component.onOffsiteFeeChanged(true);

    expect(component.feeMeta?.offsiteFeeReference).toBe('OFF-SAVED');
    expect(component.feeMeta?.offsiteFeeAmount).toEqual({
      value: 3000,
      currency: 'GBP',
    });
  });

  it('restores the saved offsite fee after disabling and re-enabling it', () => {
    mockGetApplicationListEntry.mockReturnValue(
      of({
        ...component.entryDetail,
        hasOffsiteFee: true,
        fees: [
          { offsite: false, reference: 'MAIN', value: 11 },
          {
            offsite: true,
            reference: 'OFF-SAVED',
            description: 'Saved offsite fee',
            value: 42,
          },
        ],
      } as EntryGetDetailDto),
    );
    mockGetApplicationCodeById.mockReturnValue(
      of({
        ...component.vm().appCodeDetail,
        isFeeDue: true,
        feeReference: 'MAIN',
        feeAmount: { value: 1100, currency: 'GBP' },
        offsiteFeeReference: 'OFF-CODE',
        offsiteFeeAmount: { value: 3000, currency: 'GBP' },
      } as ApplicationCodeGetDetailDto),
    );
    component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);

    expect(component.feeSectionDetailsDiffer()).toBe(true);
    component.form.controls.hasOffsiteFee.setValue(false);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      of({ hasOffsiteFee: false }),
    );
    component.onOffsiteFeeChanged(false);
    expect(component.feeMeta?.offsiteFeeAmount).toBeNull();
    expect(component.feeSectionDetailsDiffer()).toBe(false);

    component.form.controls.hasOffsiteFee.setValue(true);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      of({ hasOffsiteFee: true }),
    );
    component.onOffsiteFeeChanged(true);

    expect(component.feeMeta?.offsiteFeeReference).toBe('OFF-SAVED');
    expect(component.feeMeta?.offsiteFeeDescription).toBe('Saved offsite fee');
    expect(component.feeMeta?.offsiteFeeAmount).toEqual({
      value: 4200,
      currency: 'GBP',
    });
    expect(component.feeSectionDetailsDiffer()).toBe(true);
    expect(
      civilFeeUtils.buildCivilFeeSummary(component.feeMeta!, true),
    ).toContainEqual({ key: 'Total fee amount', value: '£53.00' });
  });

  it("does not reuse the previous code's offsite fee after selecting a replacement code", () => {
    mockGetApplicationListEntry.mockReturnValue(
      of({
        ...component.entryDetail,
        hasOffsiteFee: false,
        fees: [
          { offsite: false, reference: 'OLD-MAIN', value: 11 },
          { offsite: true, reference: 'OLD-OFF', value: 42 },
        ],
      } as EntryGetDetailDto),
    );
    component['loadEntryAndPatchForm']('AL-1', 'EN-1', null, null);
    mockGetApplicationCodeByCodeAndDate.mockReturnValue(
      of({
        ...component.vm().appCodeDetail,
        applicationCode: 'APP-200',
        feeReference: 'NEW-MAIN',
        feeAmount: { value: 2500, currency: 'GBP' },
        offsiteFeeReference: 'NEW-OFF',
        offsiteFeeAmount: { value: 3000, currency: 'GBP' },
      } as ApplicationCodeGetDetailDto),
    );
    component.onCodeSelected({ code: 'APP-200', date: '2025-11-01' });

    component.form.controls.hasOffsiteFee.setValue(true);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      of({ hasOffsiteFee: true }),
    );
    component.onOffsiteFeeChanged(true);

    expect(
      mockUpdateApplicationListEntry.mock.calls.at(-1)?.[0].entryUpdateDto
        .applicationCode,
    ).toBe('APP-200');
    expect(component.entryDetail?.applicationCode).toBe('APP-200');
    expect(component.entryDetail?.fees).toBeUndefined();
    expect(component.feeMeta?.feeReference).toBe('NEW-MAIN');
    expect(component.feeMeta?.offsiteFeeReference).toBe('NEW-OFF');
    expect(component.feeMeta?.offsiteFeeAmount).toEqual({
      value: 3000,
      currency: 'GBP',
    });

    component.form.controls.hasOffsiteFee.setValue(false);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      of({ hasOffsiteFee: false }),
    );
    component.onOffsiteFeeChanged(false);
    component.form.controls.hasOffsiteFee.setValue(true);
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      of({ hasOffsiteFee: true }),
    );
    component.onOffsiteFeeChanged(true);

    expect(component.feeMeta?.offsiteFeeReference).toBe('NEW-OFF');
    expect(component.feeMeta?.offsiteFeeAmount).toEqual({
      value: 3000,
      currency: 'GBP',
    });
  });

  it('onUpdateApplication returns early when validation fails (no submit called)', () => {
    component['form'].controls.applicantType.setValue('person');

    const personForm = component.personGroup;
    const base = personForm.getRawValue();
    personForm.reset(
      { ...base, firstName: '', middleNames: '', surname: '' },
      { emitEvent: false },
    );

    const submitEntryUpdateMock = jest.fn();
    component['submitEntryUpdate'] = submitEntryUpdateMock;

    component.onUpdateApplication();

    expect(component['appListEntryDetailState']().formSubmitted).toBe(true);

    expect(submitEntryUpdateMock).not.toHaveBeenCalled();
  });

  it('onUpdateApplication blocks a whitespace-only applicant first name', () => {
    component['form'].controls.applicantType.setValue('person');
    component.personGroup.patchValue({
      firstName: '   ',
      surname: 'Applicant',
      addressLine1: '1 Applicant Street',
    });

    component.onUpdateApplication();

    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
    expect(component['appListEntryDetailState']().summaryErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'firstName',
          text: 'Enter applicant first name',
          href: '#applicant-person-first-name',
        }),
      ]),
    );
  });

  it('onUpdateApplication returns early when EF application code has no account reference', () => {
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'EF123',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };
    component['form'].patchValue({
      applicantType: 'standard',
      standardApplicantCode: 'SA-123',
      applicationCode: 'EF123',
      lodgementDate: '2025-11-01',
      applicationNotes: {
        accountReference: null,
      },
    });
    component.onStandardApplicantCodeChanged('SA-123');
    const submitEntryUpdateMock = jest.fn();
    component['submitEntryUpdate'] = submitEntryUpdateMock;

    component.onUpdateApplication();

    expect(submitEntryUpdateMock).not.toHaveBeenCalled();
    expect(component['appListEntryDetailState']().summaryErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'applicationNotes.accountReference',
          text: 'Enter an account reference for enforcement application codes',
        }),
      ]),
    );
  });

  it('opens Results when saving with unapplied result wording changes', () => {
    Object.defineProperty(component, 'resultWordingSection', {
      value: { hasUnappliedChanges: () => true },
      configurable: true,
    });
    component.openResultSection.set(false);
    component.openNotesSection.set(true);

    component.onUpdateApplication();

    expect(component.vm().summaryErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ href: ERROR_HREFS.resultWording }),
      ]),
    );
    expect(component.openResultSection()).toBe(true);
    expect(component.openNotesSection()).toBe(true);
    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
  });

  it('opens Results for child validation errors and keeps it open when errors clear', () => {
    component.openResultSection.set(false);
    component.openNotesSection.set(true);

    component.onChildErrors('resultWording', [
      { text: 'Apply the result', href: ERROR_HREFS.resultWording },
    ]);

    expect(component.openResultSection()).toBe(true);
    expect(component.openNotesSection()).toBe(true);

    component.onChildErrors('resultWording', []);

    expect(component.openResultSection()).toBe(true);
  });

  it('onUpdateApplication calls submitEntryUpdate when validation passes', () => {
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };

    const expectedDto = {
      applicationCode: 'APP-1',
      lodgementDate: '2026-01-01',
    };
    component['buildEntryUpdateDto'] = () => expectedDto;

    const submitMock = jest.fn();
    component['submitEntryUpdate'] = submitMock;

    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged('SA-123');
    component['form'].controls.standardApplicantCode.setValue('SA-123', {
      emitEvent: false,
    });

    component.onUpdateApplication();

    expect(submitMock).toHaveBeenCalledTimes(1);
    const callArgs = submitMock.mock.calls[0];
    expect(callArgs[0]).toEqual(expectedDto);
    expect(callArgs[1]).toBeTruthy();
  });

  it('onUpdateApplication returns early when validation fails (does not call submitEntryUpdate)', () => {
    component['form'].controls.applicantType.setValue('person');

    const personForm = component.personGroup;
    const base = personForm.getRawValue();
    personForm.reset(
      { ...base, firstName: '', middleNames: '', surname: '' },
      { emitEvent: false },
    );

    const submitEntryUpdateMock = jest.fn();
    component['submitEntryUpdate'] = submitEntryUpdateMock;

    component.onUpdateApplication();

    expect(component['appListEntryDetailState']().formSubmitted).toBe(true);

    expect(submitEntryUpdateMock).not.toHaveBeenCalled();
  });

  it('onUpdateApplication builds dto and calls submitEntryUpdate when validation passes', () => {
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };

    const expectedDto = {
      applicationCode: 'APP-1',
      lodgementDate: '2026-01-01',
    };
    component['buildEntryUpdateDto'] = () => expectedDto;

    const submitMock = jest.fn();
    component['submitEntryUpdate'] = submitMock;

    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged('SA-123');
    component['form'].controls.standardApplicantCode.setValue('SA-123', {
      emitEvent: false,
    });

    component.onUpdateApplication();

    expect(submitMock).toHaveBeenCalledTimes(1);
    const callArgs = submitMock.mock.calls[0];
    expect(callArgs[0]).toEqual(expectedDto);

    const bannerArg = callArgs[1];
    expect(bannerArg).toBeTruthy();
    expect(typeof bannerArg.heading).toBe('string');
  });

  it.each(['mags1Title', 'mags2Title', 'mags3Title', 'officialTitle'] as const)(
    'opens Officials for an incomplete row after setting %s',
    (field) => {
      component.form.controls[field].setValue('x'.repeat(16));
      component.openOfficialSection.set(false);
      component.openNotesSection.set(true);
      component.openCivilFeeSection.set(true);

      component.onUpdateApplication();

      expect(component.vm().errorFound).toBe(true);
      expect(component.vm().summaryErrors).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: field })]),
      );
      expect(component.openOfficialSection()).toBe(true);
      expect(component.openNotesSection()).toBe(true);
      expect(component.openCivilFeeSection()).toBe(true);
      expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
    },
  );

  it('keeps Save recording officials disabled until its update request succeeds', () => {
    const response = new Subject<unknown>();
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };
    component['appListEntryDetailPatch']({ appListId: 'AL-1' });
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    component['buildEntryUpdateDto'] = jest.fn().mockReturnValue({});
    mockUpdateApplicationListEntry.mockReturnValueOnce(response);

    component.onSaveOfficials();

    expect(component.disableOfficialButton()).toBe(true);
    expect(component.disableSaveCompleteAppBtn()).toBe(true);

    response.next({});

    expect(component.disableOfficialButton()).toBe(false);
    expect(component.disableSaveCompleteAppBtn()).toBe(false);
  });

  it('re-enables Save recording officials when its update request fails', () => {
    const response = new Subject<unknown>();
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };
    component['appListEntryDetailPatch']({ appListId: 'AL-1' });
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    component['buildEntryUpdateDto'] = jest.fn().mockReturnValue({});
    mockUpdateApplicationListEntry.mockReturnValueOnce(response);

    component.onSaveOfficials();

    expect(component.disableOfficialButton()).toBe(true);
    expect(component.disableSaveCompleteAppBtn()).toBe(true);

    response.error(new Error('Save failed'));

    expect(component.disableOfficialButton()).toBe(false);
    expect(component.disableSaveCompleteAppBtn()).toBe(false);
  });

  it('does not save officials while a complete-application save is in progress', () => {
    const runFullSubmitValidationMock = jest.fn();
    const submitEntryUpdateMock = jest.fn();
    component['runFullSubmitValidation'] = runFullSubmitValidationMock;
    component['submitEntryUpdate'] = submitEntryUpdateMock;
    component.disableSaveCompleteAppBtn.set(true);

    component.onSaveOfficials();

    expect(runFullSubmitValidationMock).not.toHaveBeenCalled();
    expect(submitEntryUpdateMock).not.toHaveBeenCalled();
  });

  it('does not save the complete application while an officials save is in progress', () => {
    const runFullSubmitValidationMock = jest.fn();
    const submitEntryUpdateMock = jest.fn();
    component['runFullSubmitValidation'] = runFullSubmitValidationMock;
    component['submitEntryUpdate'] = submitEntryUpdateMock;
    component.disableOfficialButton.set(true);

    component.onUpdateApplication();

    expect(runFullSubmitValidationMock).not.toHaveBeenCalled();
    expect(submitEntryUpdateMock).not.toHaveBeenCalled();
  });

  it('disables all entry-save controls while updating the applicant', () => {
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    component['buildEntryUpdateDto'] = jest.fn().mockReturnValue({});
    component['submitEntryUpdate'] = jest.fn();

    component.onUpdateApplicant();

    expect(component.isUpdateDisabled).toBe(true);
    expect(component.disableOfficialButton()).toBe(true);
    expect(component.disableSaveCompleteAppBtn()).toBe(true);
  });

  it('does not update the applicant while another entry save is in progress', () => {
    const runFullSubmitValidationMock = jest.fn();
    const submitEntryUpdateMock = jest.fn();
    component['runFullSubmitValidation'] = runFullSubmitValidationMock;
    component['submitEntryUpdate'] = submitEntryUpdateMock;
    component.disableOfficialButton.set(true);

    component.onUpdateApplicant();

    expect(runFullSubmitValidationMock).not.toHaveBeenCalled();
    expect(submitEntryUpdateMock).not.toHaveBeenCalled();
  });

  it('persistHasOffsiteFee rolls back form value on API error', () => {
    // ensure we have a loaded entry and appListId set in state
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP-100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
    };
    component['appListEntryDetailPatch']({ appListId: 'AL-1' });

    // prepare API mock to error (use Observable that emits error)
    mockUpdateApplicationListEntry.mockClear();
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      new Observable((subscriber) => {
        subscriber.error(new Error('boom'));
      }),
    );

    // set form control to nextValue initially true (we'll attempt to change to false but error should rollback to prevValue)
    component['form'].controls.hasOffsiteFee.setValue(true, {
      emitEvent: false,
    });
    // call method attempting to set nextValue = false, prevValue = true
    component['persistHasOffsiteFee'](false, true);

    // update API was attempted
    expect(mockUpdateApplicationListEntry).toHaveBeenCalledTimes(1);

    // After the API error, the control should have been rolled back to prevValue and marked pristine
    expect(component['form'].controls.hasOffsiteFee.value).toBe(true);
    expect(component['form'].controls.hasOffsiteFee.pristine).toBe(true);

    // Ensure error state is set on the component state (applyMappedError sets summaryErrors / errorHint)
    const state = component['appListEntryDetailState']();
    // We don't assert specific messages here; just that an error mapping produced summaryErrors or errorHint
    expect(
      state.errorFound || state.summaryErrors.length > 0 || state.errorHint,
    ).toBeTruthy();
  });

  it.each(['full save', 'add fee details'])(
    'ticks and unticks the offsite fee without showing cached errors from %s',
    (validationSource) => {
      component.appListEntryDetailPatch({ isFeeRequired: true });
      component.openCivilFeeSection.set(true);
      fixture.detectChanges();

      const page: HTMLElement = fixture.nativeElement;
      const addFeeButton = page.querySelector<HTMLButtonElement>(
        'app-civil-fee-section .govuk-button-group button',
      )!;
      const summaryItems = () =>
        Array.from(
          page.querySelectorAll(
            'app-error-summary .govuk-error-summary__list li',
          ),
          (item) => item.textContent?.trim(),
        );
      const feeErrors = ['Select a fee status', 'Enter a valid status date'];
      let otherErrors: ReturnType<typeof summaryItems> = [];
      if (validationSource === 'full save') {
        component.form.controls.applicationNotes.controls.notes.setValue(
          'x'.repeat(3001),
        );
        page.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
        fixture.detectChanges();
        const errorsBeforeAdd = summaryItems();
        expect(errorsBeforeAdd).toEqual(expect.arrayContaining(feeErrors));
        otherErrors = errorsBeforeAdd.filter(
          (item) => !feeErrors.includes(item ?? ''),
        );
        expect(otherErrors).toContain('Notes must be 3000 characters or fewer');
      }

      component.form.patchValue({
        feeStatus: PaymentStatus.PAID,
        feeStatusDate: '2026-03-10',
        paymentRef: 'EXAMPLE',
      });
      const response = new Subject<unknown>();
      mockUpdateApplicationListEntry.mockReturnValueOnce(
        response.asObservable(),
      );
      addFeeButton.click();
      if (validationSource === 'full save') {
        fixture.detectChanges();
        expect(summaryItems()).toEqual(expect.arrayContaining(feeErrors));
      }
      const originalClone = globalThis.structuredClone;
      globalThis.structuredClone ??= cloneDeep;
      try {
        response.next({});
      } finally {
        globalThis.structuredClone = originalClone;
      }
      response.complete();
      fixture.detectChanges();
      expect(summaryItems()).toEqual(otherErrors);
      expect(component.entryDetail?.feeStatuses).toEqual([
        {
          paymentStatus: PaymentStatus.PAID,
          statusDate: '2026-03-10',
          paymentReference: 'EXAMPLE',
        },
      ]);

      if (validationSource === 'add fee details') {
        addFeeButton.click();
        fixture.detectChanges();
        expect(component.form.controls.feeStatus.hasError('required')).toBe(
          true,
        );
        expect(component.form.controls.feeStatusDate.hasError('required')).toBe(
          true,
        );
        expect(summaryItems()).toEqual([]);
      }

      const checkbox = page.querySelector<HTMLInputElement>('#offSiteFee')!;
      mockUpdateApplicationListEntry.mockClear();

      for (const checked of [true, false]) {
        checkbox.click();
        fixture.detectChanges();

        expect(checkbox.checked).toBe(checked);
        expect(component.entryDetail?.hasOffsiteFee).toBe(checked);
        expect(summaryItems()).toEqual(otherErrors);
      }
      expect(
        mockUpdateApplicationListEntry.mock.calls.map(
          ([request]) => request.entryUpdateDto.hasOffsiteFee,
        ),
      ).toEqual([true, false]);
    },
  );

  it('still blocks the offsite fee save when wording is invalid', () => {
    const wordingError = { text: 'Enter a value for “Court”', href: '#Court' };
    jest
      .spyOn(component['wordingSection']!, 'validateForSubmit')
      .mockReturnValue([wordingError]);
    component.form.controls.hasOffsiteFee.setValue(true);

    component.onOffsiteFeeChanged(true);

    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
    expect(component.form.controls.hasOffsiteFee.value).toBe(false);
    expect(component.vm().summaryErrors).toContainEqual(wordingError);
  });

  it('shows list-created success banner when listCreated=true query param is present', () => {
    (
      routeStub.snapshot as unknown as {
        queryParamMap: ReturnType<typeof convertToParamMap>;
      }
    ).queryParamMap = convertToParamMap({
      entryId: 'EN-1',
      appListId: 'AL-1',
      listCreated: 'true',
    });

    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();

    expect(
      freshComponent['appListEntryDetailState']().successBanner?.heading,
    ).toBe('Application list entry created');

    expect(
      freshComponent['appListEntryDetailState']().successBanner?.body,
    ).toBe('The application list entry has been created successfully.');
  });

  it('clearPaymentRefNavigationStateOnly removes payment reference nav state and preserves other keys', () => {
    history.replaceState(
      {
        paymentRefReturn: { updatedRowId: 'ROW-1', newPaymentReference: 'REF' },
        entryDetailSnapshot: { form: { wordingFields: [] } },
        keep: 'KEEP_ME',
      },
      '',
    );

    const replaceSpy = jest.spyOn(history, 'replaceState');

    const subject = component as unknown as {
      clearPaymentRefNavigationStateOnly: () => void;
    };

    subject.clearPaymentRefNavigationStateOnly();

    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(replaceSpy).toHaveBeenCalledWith({ keep: 'KEEP_ME' }, '');

    replaceSpy.mockRestore();
  });

  it('restores open and closed panels after returning from payment reference editing', () => {
    component.openApplicantSection.set(true);
    component.openApplicationCodeSection.set(false);
    component.openWordingSection.set(true);
    component.openRespondentSection.set(false);
    component.openCivilFeeSection.set(true);
    component.openNotesSection.set(false);
    component.openResultSection.set(true);
    component.openOfficialSection.set(false);

    const state = component.buildChangePaymentReferenceState();
    jest.spyOn(routingStateUtil, 'readNavState').mockReturnValue(state);
    fixture.destroy();
    fixture = TestBed.createComponent(ApplicationsListEntryDetail);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.openApplicantSection()).toBe(true);
    expect(component.openApplicationCodeSection()).toBe(false);
    expect(component.openWordingSection()).toBe(true);
    expect(component.openRespondentSection()).toBe(false);
    expect(component.openCivilFeeSection()).toBe(true);
    expect(component.openNotesSection()).toBe(false);
    expect(component.openResultSection()).toBe(true);
    expect(component.openOfficialSection()).toBe(false);
  });

  it('restores staged snapshot before applying payment reference update', () => {
    const readNavStateSpy = jest
      .spyOn(routingStateUtil, 'readNavState')
      .mockReturnValue({
        entryDetailSnapshot: {
          form: {
            applicantType: 'person',
            applicationCode: 'APP-200',
            lodgementDate: '2025-11-01',
            wordingFields: [
              { key: 'Court', value: 'New Court' },
              { key: 'Date', value: '2026-04-14' },
            ],
            feeStatuses: [
              {
                paymentStatus: 'Paid',
                statusDate: '2025-11-01',
                paymentReference: 'OLD',
              },
            ],
          },
          personForm: { firstName: 'Jane', surname: 'Doe' },
          organisationForm: { name: '' },
          respondentPersonForm: { firstName: '', surname: '' },
          respondentOrganisationForm: { name: '' },
          appCodeDetail: {
            applicationCode: 'APP-200',
            title: 'Staged title',
            wording: {
              template: 'At {{Court}} for {{Date}}',
              'substitution-key-constraints': [
                {
                  key: 'Court',
                  value: '',
                  constraint: {
                    length: 20,
                    type: TemplateConstraintTypeEnum.TEXT,
                  },
                },
                {
                  key: 'Date',
                  value: '',
                  constraint: {
                    length: 10,
                    type: TemplateConstraintTypeEnum.TEXT,
                  },
                },
              ],
            },
            bulkRespondentAllowed: false,
            isFeeDue: false,
            requiresRespondent: false,
            feeReference: undefined,
            startDate: '2025-01-01',
            endDate: null,
          },
          feeMeta: null,
          isFeeRequired: false,
          bulkApplicationsAllowed: false,
        },
        paymentRefReturn: {
          updatedRowId: 'Paid|2025-11-01',
          newPaymentReference: 'NEW',
        },
      });
    const updatePaymentReferenceSpy = jest
      .spyOn(civilFeeUtils, 'updatePaymentReferenceInFeeStatusesControl')
      .mockReturnValue({
        next: [
          {
            paymentStatus: 'Paid',
            statusDate: '2025-11-01',
            paymentReference: 'NEW',
          } as unknown as FeeStatus,
        ],
        changed: true,
      });

    mockUpdateApplicationListEntry.mockClear();

    const freshFixture = TestBed.createComponent(ApplicationsListEntryDetail);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();

    expect(freshComponent['form'].controls.wordingFields.value).toEqual([
      { key: 'Court', value: 'New Court' },
      { key: 'Date', value: '2026-04-14' },
    ]);

    expect(mockUpdateApplicationListEntry).toHaveBeenCalled();
    expect(
      mockUpdateApplicationListEntry.mock.calls[0][0].entryUpdateDto
        .wordingFields,
    ).toEqual([
      { key: 'Court', value: 'New Court' },
      { key: 'Date', value: '2026-04-14' },
    ]);
    expect(
      mockUpdateApplicationListEntry.mock.calls[0][0].entryUpdateDto
        .applicationCode,
    ).toBe('APP-200');

    updatePaymentReferenceSpy.mockRestore();
    readNavStateSpy.mockRestore();
  });

  it('persistFeeStatus does not call update API when fee details are added but entryDetail is missing', () => {
    component['entryDetail'] = null;

    const payload: AddFeeDetailsPayload = {
      feeStatus: PaymentStatus.PAID,
      statusDate: '2026-01-10',
      paymentReference: 'REF1',
    };

    jest.spyOn(civilFeeUtils, 'updateFeeStatusesControl').mockReturnValue({
      next: [
        {
          paymentStatus: 'Paid',
          statusDate: '2026-01-10',
          paymentReference: 'REF1',
        } as unknown as FeeStatus,
      ],
      changed: true,
    });

    component.onAddFeeDetails(payload);

    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
  });

  it.each([100, 101])(
    'selects exact version %s for the same code and only resets wording for a different ID',
    (selectedId) => {
      const wordingFields = [{ key: 'field', value: 'saved value' }];
      component.form.patchValue({
        applicationCode: 'APP-100',
        applicationCodeId: 100,
        lodgementDate: '2026-03-26',
        wordingFields,
      });
      mockGetApplicationCodeById.mockReturnValue(
        of({
          applicationCode: 'APP-100',
          applicationCodeId: selectedId,
          title: 'Selected version',
          wording: {
            template: 'New template',
            'substitution-key-constraints': [],
          },
          isFeeDue: false,
          requiresRespondent: false,
        }),
      );
      mockGetApplicationCodeById.mockClear();

      component.onCodeSelected({
        code: 'APP-100',
        date: '2026-03-26',
        applicationCodeId: selectedId,
      });

      expect(mockGetApplicationCodeById).toHaveBeenCalledWith(
        { id: selectedId, date: '2026-03-26' },
        'body',
        false,
        { transferCache: true },
      );
      expect(component.form.getRawValue().applicationCodeId).toBe(selectedId);
      expect(component.form.controls.wordingFields.value).toEqual(
        selectedId === 100 ? wordingFields : null,
      );
    },
  );

  it('onCodeSelected calls codes API and patches form when date is provided', () => {
    component['form'].patchValue({ lodgementDate: '' });

    mockGetApplicationCodeByCodeAndDate.mockReturnValue(
      of({
        applicationCode: 'APP-1',
        title: 'Title for APP-1',
        wording: { template: '...' },
        bulkRespondentAllowed: false,
        isFeeDue: false,
        requiresRespondent: false,
        feeReference: undefined,
        startDate: '2025-01-01',
        endDate: null,
      } as ApplicationCodeGetDetailDto),
    );

    mockGetApplicationCodeByCodeAndDate.mockClear();

    component.onCodeSelected({ code: 'APP-1', date: '2025-11-01' });

    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();

    expect(mockGetApplicationCodeByCodeAndDate).toHaveBeenCalledTimes(1);
    expect(mockGetApplicationCodeByCodeAndDate).toHaveBeenCalledWith(
      { code: 'APP-1', date: '2025-11-01' },
      'body',
      false,
      { transferCache: true },
    );

    expect(component['form'].controls.applicationCode.value).toBe('APP-1');
    expect(component['form'].controls.lodgementDate.value).toBe('2025-11-01');

    expect(component['appListEntryDetailState']().errorFound).toBe(false);
  });

  it('restores a same-code version selection after payment-reference navigation', () => {
    const entry = { ...component.entryDetail!, applicationCodeId: 100 };
    mockGetApplicationListEntry.mockReturnValue(of(entry));
    const savedCodeDetail = component.vm().appCodeDetail!;
    mockGetApplicationCodeById.mockReturnValueOnce(
      of({
        ...savedCodeDetail,
        applicationCodeId: 101,
        title: 'Selected newer version',
      }),
    );
    component.onCodeSelected({
      code: entry.applicationCode,
      date: entry.lodgementDate,
      applicationCodeId: 101,
    });
    mockGetApplicationCodeById.mockReturnValue(
      of({
        ...savedCodeDetail,
        applicationCodeId: 100,
      }),
    );
    const state = component.buildChangePaymentReferenceState(0);
    const readNavStateSpy = jest
      .spyOn(routingStateUtil, 'readNavState')
      .mockReturnValue({
        ...state,
        entryDetailRowState: undefined,
      });

    const snapshotFixture = TestBed.createComponent(
      ApplicationsListEntryDetail,
    );
    snapshotFixture.detectChanges();
    const restored = snapshotFixture.componentInstance;

    expect(restored.form.getRawValue().applicationCodeId).toBe(101);
    expect(restored.vm().appCodeDetail?.applicationCodeId).toBe(101);
    expect(restored.vm().appCodeDetail?.title).toBe('Selected newer version');
    snapshotFixture.destroy();
    readNavStateSpy.mockRestore();
  });

  it('onCodeSelected fetches code detail, sets appCodeDetail and resets sections when code changed', () => {
    const resetSectionsSpy = jest.spyOn(
      component['formSvc'],
      'resetSectionsOnApplicationCodeChange',
    );

    component['appListEntryDetailPatch']({
      appCodeDetail: {
        applicationCode: 'OLD-CODE',
      } as ApplicationCodeGetDetailDto,
    });

    component['form'].patchValue({
      respondent: {
        person: {
          name: { firstName: 'Old', lastName: 'Respondent' },
          contactDetails: { addressLine1: '1 Street' },
        },
      },
      numberOfRespondents: 2,
    });
    component['form'].patchValue({ lodgementDate: '2025-11-01' });

    mockGetApplicationCodeByCodeAndDate.mockReturnValue(
      of({
        applicationCode: 'APP-7',
        title: 'After update title',
        wording: { template: '... {test} ...' },
        bulkRespondentAllowed: false,
        isFeeDue: true,
        requiresRespondent: false,
        feeReference: 'CO7.2',
        feeDescription: 'Main fee description',
        feeAmount: { value: 2500, currency: 'GBP' },
        offsiteFeeReference: 'CO1.1',
        offsiteFeeDescription: 'Offsite fee description',
        offsiteFeeAmount: { value: 3000, currency: 'GBP' },
        startDate: '2025-01-01',
        endDate: null,
      } as ApplicationCodeGetDetailDto),
    );

    component.onCodeSelected({ code: 'APP-7', date: '2025-11-01' });

    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();

    expect(component['form'].controls.applicationCode.value).toBe('APP-7');

    expect(
      component['appListEntryDetailState']().appCodeDetail?.applicationCode,
    ).toBe('APP-7');
    expect(component.feeMeta).toEqual({
      feeReference: 'CO7.2',
      feeDescription: 'Main fee description',
      feeAmount: { value: 2500, currency: 'GBP' },
      offsiteFeeReference: 'CO1.1',
      offsiteFeeDescription: 'Offsite fee description',
      offsiteFeeAmount: { value: 3000, currency: 'GBP' },
    });
    expect(component['appListEntryDetailState']().isFeeRequired).toBe(true);

    expect(resetSectionsSpy).toHaveBeenCalledWith(component.forms, true);
  });

  it('onCodeSelected preserves the existing lodgement date when clearing the code selection', () => {
    component.newerApplicationCodeVersionExists.set(true);
    component['form'].patchValue({
      applicationCode: 'APP-7',
      lodgementDate: '2025-11-01',
    });

    mockGetApplicationCodeByCodeAndDate.mockClear();

    component.onCodeSelected({ code: '', date: '' });

    expect(component['form'].controls.applicationCode.value).toBe('');
    expect(component['form'].controls.lodgementDate.value).toBe('2025-11-01');
    expect(component.newerApplicationCodeVersionExists()).toBe(false);
    expect(mockGetApplicationCodeByCodeAndDate).not.toHaveBeenCalled();
  });

  it('updateApplicantErrors validates person applicant: produces first name and last name errors', () => {
    component['form'].controls.applicantType.setValue('person');

    const personForm = component.personGroup;
    const base = personForm.getRawValue();
    personForm.reset(
      {
        ...base,
        firstName: '',
        middleNames: '',
        surname: '',
        addressLine1: '24 Walton Lane', // keep address so only names fail
      },
      { emitEvent: false },
    );

    component.onUpdateApplicant();

    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();

    expect(component['appListEntryDetailState']().errorFound).toBe(true);

    const applicantErrors = component.applicantErrorItems;
    expect(Array.isArray(applicantErrors)).toBe(true);
    expect(applicantErrors.length).toBeGreaterThan(0);

    const hasFirstNameError = applicantErrors.some((e) =>
      /Enter applicant first name/i.test(e.text),
    );
    const hasSurnameError = applicantErrors.some((e) =>
      /Enter applicant last name/i.test(e.text),
    );

    expect(hasFirstNameError).toBe(true);
    expect(hasSurnameError).toBe(true);
  });

  it('onUpdateApplicant uses form service buildUpdateDto and calls update API', () => {
    const formSvc = TestBed.inject(ApplicationListEntryFormService);

    const dto: EntryUpdateDto = {
      applicationCode: 'APP-100',
      standardApplicantCode: 'SA-999',
      applicant: undefined,
    };

    jest.spyOn(formSvc, 'buildUpdateDto').mockReturnValue(dto);

    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged('SA-999');
    component['form'].controls.standardApplicantCode.setValue('SA-999', {
      emitEvent: false,
    });

    component.openApplicantSection.set(true);
    component.openCivilFeeSection.set(true);
    component.openNotesSection.set(true);
    component.openWordingSection.set(false);

    component.onUpdateApplicant();

    expect(component.openApplicantSection()).toBe(true);
    expect(component.openCivilFeeSection()).toBe(true);
    expect(component.openNotesSection()).toBe(true);
    expect(component.openWordingSection()).toBe(false);

    expect(mockUpdateApplicationListEntry).toHaveBeenCalledTimes(1);

    const [params, observe, reportProgress, options] =
      mockUpdateApplicationListEntry.mock.calls[0];

    expect(params).toEqual(
      expect.objectContaining({
        listId: 'AL-1',
        entryId: 'EN-1',
        entryUpdateDto: dto,
      }),
    );

    expect(observe).toBe('body');
    expect(reportProgress).toBe(false);
    expect(options).toEqual(expect.objectContaining({ transferCache: false }));

    expect(component['appListEntryDetailState']().successBanner).toBeNull();
    expect(component.sectionConfirmation()).toEqual({
      section: 'applicant',
      message: ENTRY_SUCCESS_MESSAGES.applicantUpdated,
    });
  });

  it('onUpdateApplicant sends an update payload without lodgementDate or detail-only fields', () => {
    component['entryDetail'] = {
      id: 'EN-1',
      listId: 'AL-1',
      applicationCode: 'APP100',
      numberOfRespondents: 0,
      lodgementDate: '2025-11-01',
      wording: {
        template: 'At {{Court}}',
        'substitution-key-constraints': [
          { key: 'Court', value: 'Court A', constraint: { length: 20 } },
        ],
      },
    } as EntryGetDetailDto;

    component['form'].patchValue({
      applicantType: 'standard',
      applicationCode: 'APP100',
      lodgementDate: '2026-01-01',
    });
    component.onStandardApplicantCodeChanged('SA-999');
    component['form'].controls.standardApplicantCode.setValue('SA-999', {
      emitEvent: false,
    });

    mockUpdateApplicationListEntry.mockClear();

    component.onUpdateApplicant();

    expect(mockUpdateApplicationListEntry).toHaveBeenCalledTimes(1);

    const updatePayload = mockUpdateApplicationListEntry.mock.calls[0][0]
      .entryUpdateDto as unknown as Record<string, unknown>;

    expect(updatePayload).not.toHaveProperty('lodgementDate');
    expect(updatePayload).not.toHaveProperty('id');
    expect(updatePayload).not.toHaveProperty('listId');
    expect(updatePayload).not.toHaveProperty('wording');
    expect(updatePayload).toEqual(
      expect.objectContaining({
        applicationCode: 'APP100',
        standardApplicantCode: 'SA-999',
      }),
    );
  });

  it('onUpdateApplicant (standard) blocks submit when no standard applicant selected (validator-driven)', () => {
    // Make it “standard” but keep selection empty
    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged(null);

    component.onUpdateApplicant();

    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
    expect(component['appListEntryDetailState']().errorFound).toBe(true);

    expect(
      component['appListEntryDetailState']().summaryErrors.some((e) =>
        /standard applicant/i.test(e.text),
      ),
    ).toBe(true);
  });

  it('onUpdateApplicant blocks submit when respondent organisation is invalid', () => {
    component['appListEntryDetailPatch']({
      appCodeDetail: {
        requiresRespondent: true,
      } as ApplicationCodeGetDetailDto,
    });

    const formSvc = TestBed.inject(ApplicationListEntryFormService);
    jest.spyOn(formSvc, 'buildUpdateDto').mockReturnValue({} as EntryUpdateDto);

    component['form'].patchValue({ respondentEntryType: 'organisation' });
    const orgForm = component['forms'].respondentOrganisationForm;
    const base = orgForm.getRawValue();

    orgForm.reset(
      {
        ...base,
        name: '',
        addressLine1: '',
      },
      { emitEvent: false },
    );

    orgForm.markAllAsTouched();
    orgForm.updateValueAndValidity({ emitEvent: false });

    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged('SA-999');

    component.onUpdateApplicant();

    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
    expect(component['appListEntryDetailState']().errorFound).toBe(true);

    expect(
      component['appListEntryDetailState']().summaryErrors.some((e) =>
        /Enter respondent organisation name/i.test(e.text),
      ),
    ).toBe(true);
  });

  it.each([0, '0'])(
    'onUpdateApplication rejects optional bulk count %p',
    (count) => {
      component['appListEntryDetailPatch']({
        appCodeDetail: {
          requiresRespondent: false,
        } as ApplicationCodeGetDetailDto,
      });
      component['form'].patchValue({
        applicantType: 'standard',
        respondentEntryType: 'bulk',
        numberOfRespondents: count as number,
      });
      component.onStandardApplicantCodeChanged('SA-123');

      component.onUpdateApplication();

      expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
      expect(component.respondentErrorItems).toEqual([
        {
          id: 'numberOfRespondents',
          text: 'Number of respondents must be a whole number from 1 to 9999',
          href: '#respondent-number-of-respondents',
        },
      ]);
      expect(component.vm().summaryErrors).toEqual(
        component.respondentErrorItems,
      );
    },
  );

  it.each([
    ['personForm', 'person', 'firstName', '#applicant-person-first-name'],
    ['organisationForm', 'org', 'name', '#applicant-org-name'],
    [
      'respondentPersonForm',
      'person',
      'firstName',
      '#respondent-person-first-name',
    ],
    ['respondentOrganisationForm', 'org', 'name', '#respondent-org-name'],
  ] as const)(
    'keeps %s field errors until the next save',
    (formName, applicantType, field, href) => {
      component['form'].patchValue({
        applicantType,
        respondentEntryType:
          formName === 'respondentPersonForm' ? 'person' : 'organisation',
      });
      component['appListEntryDetailPatch']({
        appCodeDetail: {
          requiresRespondent: true,
        } as ApplicationCodeGetDetailDto,
      });
      const group = component['forms'][formName];
      group.reset();
      group.get(field)!.setValue('   ');
      expect(component.vm().summaryErrors).toEqual([]);

      component.onUpdateApplication();
      const error = expect.objectContaining({ href });
      expect(component.vm().summaryErrors).toContainEqual(error);
      const submitAttempt = component.submitAttempt();
      group.get(field)!.setValue('  ');
      expect(component.vm().summaryErrors).toContainEqual(error);

      group.get(field)!.setValue('Example');
      const errors = formName.startsWith('respondent')
        ? component.respondentErrorItems
        : component.applicantErrorItems;
      expect(group.get(field)?.valid).toBe(true);
      expect(errors).toContainEqual(error);
      expect(component.vm().summaryErrors).toContainEqual(error);
      expect(component.submitAttempt()).toBe(submitAttempt);

      const feeError = {
        id: 'paymentRef',
        text: 'Enter a valid payment reference',
      };
      component.onChildErrors('civilFee', [feeError]);
      expect(component.vm().summaryErrors).toContainEqual(feeError);
      expect(component.vm().summaryErrors).toContainEqual(error);

      component.onUpdateApplication();
      expect(component.vm().summaryErrors).not.toContainEqual(error);
      group.get(field)!.setValue('   ');
      expect(component.vm().summaryErrors).not.toContainEqual(error);
      component.onUpdateApplication();
      expect(component.vm().summaryErrors).toContainEqual(error);
      expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();
    },
  );

  it('waits until the next save to show errors for a newly populated optional respondent', () => {
    component['forms'].respondentPersonForm.reset();
    component['forms'].respondentOrganisationForm.reset();
    component['form'].patchValue({
      respondentEntryType: 'person',
      numberOfRespondents: null,
    });
    component['appListEntryDetailPatch']({
      appCodeDetail: {
        requiresRespondent: false,
      } as ApplicationCodeGetDetailDto,
      formSubmitted: true,
    });

    expect(component.respondentErrorItems).toEqual([]);

    component['forms'].respondentPersonForm.patchValue({
      firstName: 'Jane',
    });

    expect(component.respondentErrorItems).toEqual([]);
    component.onUpdateApplication();
    expect(component.respondentErrorItems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ href: '#respondent-person-surname' }),
      ]),
    );
    expect(
      component['appListEntryDetailState']().summaryErrors.some(
        ({ text }) => text === 'Enter respondent last name',
      ),
    ).toBe(true);
  });

  it('toEntryDetailPatch maps wordingFields to values and preserves other fields', () => {
    component['entryDetail'] = {
      wording: {
        template: 'At {{courtName}} for {{organisationName}}',
        'substitution-key-constraints': [
          { key: 'courtName', value: 'Old Court', constraint: { length: 20 } },
          {
            key: 'organisationName',
            value: 'Old Org',
            constraint: { length: 20 },
          },
        ],
      },
    } as EntryGetDetailDto;

    const entryUpdateDto = {
      applicationCode: 'APP-200',
      lodgementDate: '2026-01-01',
      wordingFields: [
        { key: 'courtName', value: 'Court A' },
        { key: 'organisationName', value: 'Org B' },
      ],
    } as unknown as EntryUpdateDto;

    const patch = (
      component as unknown as {
        toEntryDetailPatch: (
          dto: EntryUpdateDto,
        ) => Partial<EntryGetDetailDto> & { wordingFields?: string[] };
      }
    ).toEntryDetailPatch(entryUpdateDto);

    expect(patch).toEqual(
      expect.objectContaining({
        applicationCode: 'APP-200',
        lodgementDate: '2026-01-01',
        wordingFields: ['Court A', 'Org B'],
        wording: {
          template: 'At {{courtName}} for {{organisationName}}',
          'substitution-key-constraints': [
            {
              key: 'courtName',
              value: 'Court A',
              constraint: { length: 20 },
            },
            {
              key: 'organisationName',
              value: 'Org B',
              constraint: { length: 20 },
            },
          ],
        },
      }),
    );
  });

  it('getWordingObjectValues prefers staged form wording over entry detail wording', () => {
    component['form'].controls.wordingFields.setValue([
      { key: 'Court', value: 'Court B' },
      { key: 'Date', value: '2026-05-01' },
    ]);

    expect(
      component.getWordingObjectValues({
        template: 'At {{Court}} for {{Date}}',
        'substitution-key-constraints': [
          {
            key: 'Court',
            value: 'Court A',
            constraint: {
              length: 20,
              type: TemplateConstraintTypeEnum.TEXT,
            },
          },
          {
            key: 'Date',
            value: '2026-04-13',
            constraint: {
              length: 10,
              type: TemplateConstraintTypeEnum.TEXT,
            },
          },
        ],
      }),
    ).toEqual({
      template: 'At {{Court}} for {{Date}}',
      'substitution-key-constraints': [
        {
          key: 'Court',
          value: 'Court B',
          constraint: { length: 20, type: TemplateConstraintTypeEnum.TEXT },
        },
        {
          key: 'Date',
          value: '2026-05-01',
          constraint: { length: 10, type: TemplateConstraintTypeEnum.TEXT },
        },
      ],
    });
  });

  it('mergeEntryDetailUpdate applies patch and lets response override', () => {
    component['entryDetail'] = {
      applicationCode: 'APP-100',
      lodgementDate: '2025-11-01',
      wordingFields: ['Old wording'],
      feeStatuses: [],
    } as unknown as EntryDetailWithWordingSnapshot;

    const entryUpdateDto = {
      applicationCode: 'APP-200',
      wordingFields: [{ key: 'courtName', value: 'Court A' }],
      feeStatuses: [],
    } as unknown as EntryUpdateDto;

    const res = {
      applicationCode: 'APP-300',
      respondent: { organisation: { name: 'Org X' } },
    } as Partial<EntryGetDetailDto>;

    (
      component as unknown as {
        mergeEntryDetailUpdate: (
          dto: EntryUpdateDto,
          res: Partial<EntryGetDetailDto> | null | undefined,
        ) => void;
      }
    ).mergeEntryDetailUpdate(entryUpdateDto, res);

    expect(component['entryDetail']?.applicationCode).toBe('APP-300');
    expect(
      (component['entryDetail'] as EntryDetailWithWordingSnapshot)
        ?.wordingFields,
    ).toEqual(['Court A']);
    expect(component['entryDetail']?.respondent).toEqual(res.respondent);
  });

  it('mergeEntryDetailUpdate uses patch when response is empty', () => {
    component['entryDetail'] = {
      applicationCode: 'APP-100',
      wordingFields: ['Old wording'],
      feeStatuses: [],
    } as unknown as EntryDetailWithWordingSnapshot;

    const entryUpdateDto = {
      applicationCode: 'APP-200',
      wordingFields: [{ key: 'courtName', value: 'Court A' }],
      feeStatuses: [],
    } as unknown as EntryUpdateDto;

    (
      component as unknown as {
        mergeEntryDetailUpdate: (
          dto: EntryUpdateDto,
          res: Partial<EntryGetDetailDto> | null | undefined,
        ) => void;
      }
    ).mergeEntryDetailUpdate(entryUpdateDto, {});

    expect(component['entryDetail']?.applicationCode).toBe('APP-200');
    expect(
      (component['entryDetail'] as EntryDetailWithWordingSnapshot)
        ?.wordingFields,
    ).toEqual(['Court A']);
  });

  it('onCodeSelected sets isFeeRequired from app-code response isFeeDue', () => {
    component['form'].patchValue({ lodgementDate: '2025-11-01' });

    mockGetApplicationCodeByCodeAndDate.mockReturnValue(
      of({
        applicationCode: 'APP-1',
        title: 'Title for APP-1',
        wording: { template: '...' },
        bulkRespondentAllowed: false,
        isFeeDue: true,
        requiresRespondent: false,
        feeReference: undefined,
        startDate: '2025-01-01',
        endDate: null,
      } as ApplicationCodeGetDetailDto),
    );

    component.onCodeSelected({ code: 'APP-1', date: '2025-11-01' });

    expect(component['appListEntryDetailState']().isFeeRequired).toBe(true);
  });

  it('onAddFeeDetails: when helper returns changed=false, does not call update API', () => {
    const spy = jest
      .spyOn(civilFeeUtils, 'updateFeeStatusesControl')
      .mockReturnValue({ next: [], changed: false });

    const payload: AddFeeDetailsPayload = {
      feeStatus: PaymentStatus.PAID,
      statusDate: '2026-01-10',
      paymentReference: 'REF1',
    };

    component.onAddFeeDetails(payload);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();

    spy.mockRestore();
  });

  it.each([
    [false, 1],
    [true, 2],
  ] as const)(
    'onAddFeeDetails respects moved focus %s and announces %s saved statuses',
    fakeAsync((movedFocus: boolean, count: number) => {
      const next: FeeStatus[] = [
        {
          paymentStatus: 'Paid',
          statusDate: '2026-01-10',
          paymentReference: 'REF1',
        } as unknown as FeeStatus,
      ];

      if (count === 2) {
        next.push({ ...next[0] });
      }
      const announcement = `Fee details saved. ${count} ${count === 1 ? 'fee status' : 'fee statuses'} in the table.`;
      const spy = jest
        .spyOn(civilFeeUtils, 'updateFeeStatusesControl')
        .mockReturnValue({ next, changed: true });

      const payload: AddFeeDetailsPayload = {
        feeStatus: PaymentStatus.PAID,
        statusDate: '2026-01-10',
        paymentReference: 'REF1',
      };

      component['entryDetail'] = {
        id: 'EN-1',
        listId: 'AL-1',
        applicationCode: 'APP-100',
        notes: 'persisted note',
        numberOfRespondents: 0,
        lodgementDate: '2025-11-01',
      };
      component['form'].controls.applicationCode.setValue('APP-200', {
        emitEvent: false,
      });
      component['form'].controls.applicationNotes.controls.notes.setValue(
        'draft note',
        { emitEvent: false },
      );

      component['form'].controls.applicantType.setValue('standard');
      component.onStandardApplicantCodeChanged('SA-999');
      component['appListEntryDetailPatch']({ isFeeRequired: true });
      component.openCivilFeeSection.set(true);
      fixture.detectChanges();
      const addButton = fixture.nativeElement.querySelector(
        'app-civil-fee-section button.govuk-button',
      );
      addButton.focus();
      const otherControl = fixture.nativeElement.querySelector(
        '.govuk-accordion__section-button',
      );
      const response = new Subject<unknown>();
      mockUpdateApplicationListEntry.mockReturnValueOnce(response);
      const originalClone = globalThis.structuredClone;
      globalThis.structuredClone ??= cloneDeep;
      try {
        component.onAddFeeDetails(payload);
        expect(component.sectionConfirmation()).toBeNull();
        expect(component.feeSaveDescription()).toBe('');
        if (movedFocus) {
          otherControl.focus();
        }
        response.next({});
        response.complete();
        fixture.detectChanges();
        tick();
      } finally {
        globalThis.structuredClone = originalClone;
      }

      expect(component.sectionSaveStatus()).toBe(
        movedFocus ? announcement : '',
      );
      expect(component.feeSaveDescription()).toBe(
        `${count} ${count === 1 ? 'fee status' : 'fee statuses'} in the table.`,
      );
      expect(
        fixture.nativeElement.querySelector(
          'app-civil-fee-section [role="status"]',
        ),
      ).toBeNull();
      expect(component.vm().successBanner).toBeNull();
      const banner = fixture.nativeElement.querySelector('#fees-save-banner');
      expect(banner.textContent).toContain('Fee details saved.');
      expect(banner.querySelector('.moj-alert__heading')).toBeNull();
      expect(banner.getAttribute('aria-label')).toBe(announcement);
      expect(banner.textContent).not.toContain('in the table.');
      expect(document.activeElement).toBe(movedFocus ? otherControl : banner);
      const dismiss = banner.querySelector('.moj-alert__dismiss');
      dismiss.focus();
      dismiss.click();
      fixture.detectChanges();
      expect(component.sectionConfirmation()).toBeNull();
      expect(document.activeElement).toBe(addButton);
      expect(spy).toHaveBeenCalledTimes(1);

      expect(mockUpdateApplicationListEntry).toHaveBeenCalledTimes(1);
      const call = mockUpdateApplicationListEntry.mock.calls[0];
      const params = call[0];

      expect(params.listId).toBe('AL-1');
      expect(params.entryId).toBe('EN-1');
      expect(params.entryUpdateDto).toEqual(
        expect.objectContaining({
          applicationCode: 'APP-200',
          notes: 'persisted note',
          feeStatuses: next,
        }),
      );

      spy.mockRestore();
    }),
  );

  it('onAddFeeDetails rolls back feeStatuses when update API errors', () => {
    const previous: FeeStatus[] = [
      {
        paymentStatus: 'UNDERTAKEN',
        statusDate: '2026-01-09',
        paymentReference: 'OLD',
      } as unknown as FeeStatus,
    ];
    const next: FeeStatus[] = [
      ...previous,
      {
        paymentStatus: 'PAID',
        statusDate: '2026-01-10',
        paymentReference: 'NEW',
      } as unknown as FeeStatus,
    ];

    component.form.controls.feeStatuses.setValue(previous, {
      emitEvent: false,
    });

    const helperSpy = jest
      .spyOn(civilFeeUtils, 'updateFeeStatusesControl')
      .mockReturnValue({ next, changed: true });

    mockUpdateApplicationListEntry.mockClear();
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      new Observable((subscriber) => {
        subscriber.error(new Error('boom'));
      }),
    );

    const payload: AddFeeDetailsPayload = {
      feeStatus: PaymentStatus.PAID,
      statusDate: '2026-01-10',
      paymentReference: 'NEW',
    };

    component.feeSaveDescription.set(
      'Fee details saved. 1 fee status in the table.',
    );
    component.sectionSaveStatus.set('Fee details saved.');
    component.onAddFeeDetails(payload);
    expect(component.sectionSaveStatus()).toBe('');
    expect(component.feeSaveDescription()).toBe('');
    expect(component.sectionConfirmation()).toBeNull();

    expect(component.form.controls.feeStatuses.value).toEqual(previous);
    expect(component.form.controls.feeStatuses.pristine).toBe(true);

    helperSpy.mockRestore();
  });

  it('applyPaymentRefReturn: when helper returns changed=false, does not call update API', () => {
    const spy = jest
      .spyOn(civilFeeUtils, 'updatePaymentReferenceInFeeStatusesControl')
      .mockReturnValue({ next: [], changed: false });

    const subject = component as unknown as PaymentRefApplier;

    subject.applyPaymentRefReturn('ROW-1', 'NEW');

    expect(spy).toHaveBeenCalledTimes(1);
    expect(mockUpdateApplicationListEntry).not.toHaveBeenCalled();

    spy.mockRestore();
  });

  it('applyPaymentRefReturn: when helper returns changed=true, persists feeStatuses via update API and focuses the Civil fee confirmation on return', fakeAsync(() => {
    const next: FeeStatus[] = [
      {
        paymentStatus: 'Paid',
        statusDate: '2026-01-10',
        paymentReference: 'NEW',
      } as unknown as FeeStatus,
    ];

    const spy = jest
      .spyOn(civilFeeUtils, 'updatePaymentReferenceInFeeStatusesControl')
      .mockReturnValue({ next, changed: true });

    component['form'].controls.applicantType.setValue('standard');
    component.onStandardApplicantCodeChanged('SA-999');
    component.openCivilFeeSection.set(false);
    (document.activeElement as HTMLElement)?.blur();
    const subject = component as unknown as PaymentRefApplier;
    const originalClone = globalThis.structuredClone;
    globalThis.structuredClone ??= cloneDeep;
    try {
      subject.applyPaymentRefReturn('ROW-1', '  NEW  ');
    } finally {
      globalThis.structuredClone = originalClone;
    }

    expect(spy).toHaveBeenCalledTimes(1);

    expect(mockUpdateApplicationListEntry).toHaveBeenCalledTimes(1);
    const call = mockUpdateApplicationListEntry.mock.calls[0];
    const params = call[0];

    expect(params.listId).toBe('AL-1');
    expect(params.entryId).toBe('EN-1');
    expect(params.entryUpdateDto).toEqual(
      expect.objectContaining({
        feeStatuses: next,
      }),
    );

    fixture.detectChanges();
    tick();
    const banner = fixture.nativeElement.querySelector('#fees-save-banner');
    expect(banner).not.toBeNull();
    expect(component.openCivilFeeSection()).toBe(true);
    expect(document.activeElement).toBe(banner);
    spy.mockRestore();
  }));

  it('applyPaymentRefReturn rolls back feeStatuses when update API errors', () => {
    const previous: FeeStatus[] = [
      {
        paymentStatus: 'UNDERTAKEN',
        statusDate: '2026-01-10',
        paymentReference: 'OLD',
      } as unknown as FeeStatus,
    ];
    const next: FeeStatus[] = [
      {
        paymentStatus: 'UNDERTAKEN',
        statusDate: '2026-01-10',
        paymentReference: 'NEW',
      } as unknown as FeeStatus,
    ];

    component.form.controls.feeStatuses.setValue(previous, {
      emitEvent: false,
    });

    const helperSpy = jest
      .spyOn(civilFeeUtils, 'updatePaymentReferenceInFeeStatusesControl')
      .mockReturnValue({ next, changed: true });

    mockUpdateApplicationListEntry.mockClear();
    mockUpdateApplicationListEntry.mockReturnValueOnce(
      new Observable((subscriber) => {
        subscriber.error(new Error('boom'));
      }),
    );

    const subject = component as unknown as PaymentRefApplier;
    subject.applyPaymentRefReturn('ROW-1', 'NEW');

    expect(component.form.controls.feeStatuses.value).toEqual(previous);
    expect(component.form.controls.feeStatuses.pristine).toBe(true);

    helperSpy.mockRestore();
  });

  it('onChildErrors stores resultWording child errors', () => {
    const errors = [
      {
        text: 'Enter a value for “Date” in the result wording section',
        href: '#Date',
      },
    ];

    component.onChildErrors('resultWording', errors);

    expect(component['childErrors'].resultWording).toEqual(errors);
    expect(component['appListEntryDetailState']().summaryErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: 'Enter a value for “Date” in the result wording section',
          href: '#Date',
        }),
      ]),
    );
    expect(component['appListEntryDetailState']().errorFound).toBe(true);
  });

  it('onSubmitResults stores result changes for the complete application save', () => {
    const payload = makeResultPayload({
      pendingToCreate: [makePendingResultRow()],
      existingToUpdate: [
        {
          resultId: 'R-1',
          resultCode: 'RC2',
          wordingFields: [{ key: 'Court', value: 'Court A' }],
        },
      ],
    });
    const setPendingSpy = jest
      .spyOn(component.resultsFacade, 'setPending')
      .mockImplementation();
    const submitSpy = jest
      .spyOn(component.resultsFacade, 'submitResultChanges')
      .mockImplementation();
    component['appListEntryDetailPatch']({
      successBanner: ENTRY_SUCCESS_MESSAGES.listCreated,
    });

    component.onSubmitResults(payload);

    const state = component['appListEntryDetailState']();
    expect(state.successBanner).toBeNull();
    expect(setPendingSpy).toHaveBeenCalledWith(payload.pendingToCreate);
    expect(submitSpy).not.toHaveBeenCalled();
    expect(component.resultAppliedBannerVisible()).toBe(true);
    expect(state.pendingResults).toBe(true);
    expect(state.resultsPayload).toEqual({
      listId: 'AL-1',
      entryId: 'EN-1',
      payload,
    });
  });

  it('onSubmitResults returns early when the list id is missing', () => {
    component['appListEntryDetailPatch']({ appListId: '' });
    const payload = makeResultPayload({
      pendingToCreate: [makePendingResultRow()],
    });
    const setPendingSpy = jest
      .spyOn(component.resultsFacade, 'setPending')
      .mockImplementation();

    component.onSubmitResults(payload);

    const state = component['appListEntryDetailState']();
    expect(setPendingSpy).not.toHaveBeenCalled();
    expect(component.resultAppliedBannerVisible()).toBe(false);
    expect(state.pendingResults).toBe(false);
    expect(state.resultsPayload.payload).toEqual({
      pendingToCreate: [],
      existingToUpdate: [],
    });
  });

  it('onPendingChange updates the stored payload when applied pending rows change', () => {
    const appliedRow = makePendingResultRow({ tempId: 'tmp-applied' });
    const remainingRow = makePendingResultRow({
      tempId: 'tmp-remaining',
      resultCode: 'RC3',
    });
    component['appListEntryDetailPatch']({
      pendingResults: true,
      resultsPayload: {
        listId: 'AL-1',
        entryId: 'EN-1',
        payload: makeResultPayload({ pendingToCreate: [appliedRow] }),
      },
    });
    const setPendingSpy = jest
      .spyOn(component.resultsFacade, 'setPending')
      .mockImplementation();

    component.onPendingChange([remainingRow]);

    const state = component['appListEntryDetailState']();
    expect(setPendingSpy).toHaveBeenCalledWith([remainingRow]);
    expect(state.pendingResults).toBe(true);
    expect(state.resultsPayload.payload.pendingToCreate).toEqual([
      remainingRow,
    ]);
  });

  it('onPendingChange clears pendingResults when all applied pending rows are removed', () => {
    component['appListEntryDetailPatch']({
      pendingResults: true,
      resultsPayload: {
        listId: 'AL-1',
        entryId: 'EN-1',
        payload: makeResultPayload({
          pendingToCreate: [makePendingResultRow()],
        }),
      },
    });
    const setPendingSpy = jest
      .spyOn(component.resultsFacade, 'setPending')
      .mockImplementation();
    component.resultAppliedBannerVisible.set(true);

    component.onPendingChange([]);

    const state = component['appListEntryDetailState']();
    expect(setPendingSpy).toHaveBeenCalledWith([]);
    expect(state.pendingResults).toBe(false);
    expect(state.resultsPayload.payload.pendingToCreate).toEqual([]);
    expect(component.resultAppliedBannerVisible()).toBe(false);
  });

  it('onPendingChange keeps pendingResults when existing updates remain', () => {
    const existingToUpdate = [
      {
        resultId: 'R-1',
        resultCode: 'RC2',
        wordingFields: [{ key: 'Court', value: 'Court A' }],
      },
    ];
    component['appListEntryDetailPatch']({
      pendingResults: true,
      resultsPayload: {
        listId: 'AL-1',
        entryId: 'EN-1',
        payload: makeResultPayload({
          pendingToCreate: [makePendingResultRow()],
          existingToUpdate,
        }),
      },
    });
    jest.spyOn(component.resultsFacade, 'setPending').mockImplementation();

    component.onPendingChange([]);

    const state = component['appListEntryDetailState']();
    expect(state.pendingResults).toBe(true);
    expect(state.resultsPayload.payload).toEqual({
      pendingToCreate: [],
      existingToUpdate,
    });
  });

  it('onPendingChange does not patch stored results when no pending result was applied', () => {
    const initialResultsPayload =
      component['appListEntryDetailState']().resultsPayload;
    const row = makePendingResultRow();
    const setPendingSpy = jest
      .spyOn(component.resultsFacade, 'setPending')
      .mockImplementation();

    component.onPendingChange([row]);

    const state = component['appListEntryDetailState']();
    expect(setPendingSpy).toHaveBeenCalledWith([row]);
    expect(state.resultsPayload).toBe(initialResultsPayload);
    expect(state.pendingResults).toBe(false);
  });

  it('onUpdateApplication submits stored result changes before updating the entry', () => {
    const payload = makeResultPayload({
      pendingToCreate: [makePendingResultRow()],
    });
    const expectedDto: EntryUpdateDto = {
      applicationCode: 'APP-1',
    };
    component['appListEntryDetailPatch']({
      pendingResults: true,
      resultsPayload: { listId: 'AL-1', entryId: 'EN-1', payload },
    });
    component.resultAppliedBannerVisible.set(true);
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    component['buildEntryUpdateDto'] = jest.fn().mockReturnValue(expectedDto);
    const submitEntryUpdateMock = jest.fn();
    component['submitEntryUpdate'] = submitEntryUpdateMock;
    const submitResultsSpy = jest
      .spyOn(component.resultsFacade, 'submitResultChanges')
      .mockImplementation((_listId, _entryId, _payload, onSuccess) => {
        onSuccess?.();
      });
    const initialAttempt = component.wordingSubmitAttempt();

    component.onUpdateApplication();

    expect(component.wordingSubmitAttempt()).toBe(initialAttempt + 1);
    expect(submitResultsSpy).toHaveBeenCalledWith(
      'AL-1',
      'EN-1',
      payload,
      expect.any(Function),
      expect.any(Function),
    );
    expect(component.resultAppliedBannerVisible()).toBe(false);
    expect(component['appListEntryDetailState']().pendingResults).toBe(false);
    expect(submitEntryUpdateMock).toHaveBeenCalledWith(
      expectedDto,
      ENTRY_SUCCESS_MESSAGES.listUpdated,
    );
  });

  it('onUpdateApplication maps errors from stored result changes and does not update the entry', () => {
    const payload = makeResultPayload({
      existingToUpdate: [
        {
          resultId: 'R-1',
          resultCode: 'RC2',
          wordingFields: [{ key: 'Court', value: 'Court A' }],
        },
      ],
    });
    const expectedDto: EntryUpdateDto = {
      applicationCode: 'APP-1',
    };
    const error = new Error('result update failed');
    component['appListEntryDetailPatch']({
      pendingResults: true,
      resultsPayload: { listId: 'AL-1', entryId: 'EN-1', payload },
    });
    component['runFullSubmitValidation'] = jest.fn().mockReturnValue(false);
    component['buildEntryUpdateDto'] = jest.fn().mockReturnValue(expectedDto);
    const submitEntryUpdateMock = jest.fn();
    const applyMappedErrorMock = jest.fn();
    component['submitEntryUpdate'] = submitEntryUpdateMock;
    component['applyMappedError'] = applyMappedErrorMock;
    jest
      .spyOn(component.resultsFacade, 'submitResultChanges')
      .mockImplementation(
        (_listId, _entryId, _payload, _onSuccess, onError) => {
          onError?.(error);
        },
      );

    component.onUpdateApplication();

    expect(applyMappedErrorMock).toHaveBeenCalledWith(error);
    expect(component['appListEntryDetailState']().pendingResults).toBe(true);
    expect(submitEntryUpdateMock).not.toHaveBeenCalled();
  });
});

describe('officials mapping', () => {
  const createFormValue = (
    overrides: Partial<ApplicationsListEntryFormValue> = {},
  ): ApplicationsListEntryFormValue => ({
    applicationTitle: null,
    applicantType: 'person',
    applicant: null,
    standardApplicantCode: null,
    applicationCode: null,
    respondentEntryType: 'person',
    respondent: null,
    numberOfRespondents: null,
    wordingFields: null,
    feeStatuses: null,
    hasOffsiteFee: null,
    feeStatus: null,
    feeStatusDate: null,
    paymentRef: null,
    applicationNotes: {
      notes: null,
      caseReference: null,
      accountReference: null,
    },
    lodgementDate: null,
    courtName: null,
    organisationName: null,
    accountReference: null,
    applicationDetails: null,
    resultCode: null,
    mags1Title: null,
    mags1FirstName: null,
    mags1Surname: null,
    mags2Title: null,
    mags2FirstName: null,
    mags2Surname: null,
    mags3Title: null,
    mags3FirstName: null,
    mags3Surname: null,
    officialTitle: null,
    officialFirstName: null,
    officialSurname: null,
    ...overrides,
  });

  describe('buildOfficialsFromFormValue', () => {
    it('returns empty object when no magistrate or official names are filled', () => {
      const result = buildOfficialsFromFormValue(createFormValue());

      expect(result).toEqual({});
    });

    it('builds magistrate officials when first name and surname are filled and trims values', () => {
      const result = buildOfficialsFromFormValue(
        createFormValue({
          mags1Title: ' mr ',
          mags1FirstName: ' John ',
          mags1Surname: ' Smith ',
          mags2Title: 'dr',
          mags2FirstName: ' Jane ',
          mags2Surname: ' Doe ',
        }),
      );

      expect(result).toEqual({
        officials: [
          {
            type: OfficialType.MAGISTRATE,
            title: 'mr',
            forename: 'John',
            surname: 'Smith',
          },
          {
            type: OfficialType.MAGISTRATE,
            title: 'dr',
            forename: 'Jane',
            surname: 'Doe',
          },
        ],
      });
    });

    it('includes a magistrate when only first name is filled', () => {
      const result = buildOfficialsFromFormValue(
        createFormValue({
          mags1FirstName: 'OnlyFirst',
          mags1Surname: null,
        }),
      );

      expect(result).toEqual({
        officials: [
          {
            type: OfficialType.MAGISTRATE,
            title: undefined,
            forename: 'OnlyFirst',
            surname: undefined,
          },
        ],
      });
    });

    it('includes a magistrate when only surname is filled', () => {
      const result = buildOfficialsFromFormValue(
        createFormValue({
          mags1FirstName: '   ',
          mags1Surname: 'OnlySurname',
        }),
      );

      expect(result).toEqual({
        officials: [
          {
            type: OfficialType.MAGISTRATE,
            title: undefined,
            forename: undefined,
            surname: 'OnlySurname',
          },
        ],
      });
    });

    it('builds clerk official when official names are filled', () => {
      const result = buildOfficialsFromFormValue(
        createFormValue({
          officialTitle: ' ms ',
          officialFirstName: ' Alice ',
          officialSurname: ' Brown ',
        }),
      );

      expect(result).toEqual({
        officials: [
          {
            type: OfficialType.CLERK,
            title: 'ms',
            forename: 'Alice',
            surname: 'Brown',
          },
        ],
      });
    });

    it('returns magistrates first and clerk last when both exist', () => {
      const result = buildOfficialsFromFormValue(
        createFormValue({
          mags1FirstName: 'Mag',
          mags1Surname: 'One',
          officialFirstName: 'Clerk',
          officialSurname: 'User',
        }),
      );

      expect(result).toEqual({
        officials: [
          {
            type: OfficialType.MAGISTRATE,
            title: undefined,
            forename: 'Mag',
            surname: 'One',
          },
          {
            type: OfficialType.CLERK,
            title: undefined,
            forename: 'Clerk',
            surname: 'User',
          },
        ],
      });
    });
  });

  describe('officialsToFormPatch', () => {
    it('returns empty object when officials is undefined', () => {
      expect(officialsToFormPatch(undefined)).toEqual({});
    });

    it('returns empty object when officials is null', () => {
      expect(officialsToFormPatch(null)).toEqual({});
    });

    it('returns empty object when officials is empty', () => {
      expect(officialsToFormPatch([])).toEqual({});
    });

    it('maps magistrates into form slots in order and preserves title values', () => {
      const result = officialsToFormPatch([
        {
          type: OfficialType.MAGISTRATE,
          title: 'HHJ',
          forename: 'John',
          surname: 'Smith',
        },
        {
          type: OfficialType.MAGISTRATE,
          title: 'D.J.',
          forename: 'Jane',
          surname: 'Doe',
        },
      ]);

      expect(result).toEqual(
        expect.objectContaining({
          mags1Title: 'HHJ',
          mags1FirstName: 'John',
          mags1Surname: 'Smith',
          mags2Title: 'D.J.',
          mags2FirstName: 'Jane',
          mags2Surname: 'Doe',
        }),
      );
    });

    it('maps clerk into official fields', () => {
      const result = officialsToFormPatch([
        {
          type: OfficialType.CLERK,
          title: 'Dr',
          forename: 'Alex',
          surname: 'Taylor',
        },
      ]);

      expect(result).toEqual({
        officialTitle: 'Dr',
        officialFirstName: 'Alex',
        officialSurname: 'Taylor',
      });
    });

    it('maps null clerk names back to null title', () => {
      const result = officialsToFormPatch([
        {
          type: OfficialType.CLERK,
          title: undefined,
          forename: undefined,
          surname: undefined,
        },
      ]);

      expect(result).toEqual({
        officialTitle: null,
        officialFirstName: null,
        officialSurname: null,
      });
    });

    it.each([
      'HHJ',
      'hhj',
      'HHJ.',
      'DJ',
      'dj',
      'D.J.',
      'Mr',
      'Mrs',
      'Miss',
      'Dr',
      'Other',
    ])(
      'preserves existing official title value %s in the form patch',
      (title) => {
        const result = officialsToFormPatch([
          {
            type: OfficialType.MAGISTRATE,
            title,
            forename: 'John',
            surname: 'Smith',
          },
        ]);

        expect(result).toEqual(
          expect.objectContaining({
            mags1Title: title,
          }),
        );
      },
    );

    it('only maps the first three magistrates', () => {
      const result = officialsToFormPatch([
        {
          type: OfficialType.MAGISTRATE,
          title: 'Mr',
          forename: 'One',
          surname: 'A',
        },
        {
          type: OfficialType.MAGISTRATE,
          title: 'Mrs',
          forename: 'Two',
          surname: 'B',
        },
        {
          type: OfficialType.MAGISTRATE,
          title: 'Miss',
          forename: 'Three',
          surname: 'C',
        },
        {
          type: OfficialType.MAGISTRATE,
          title: 'Dr',
          forename: 'Four',
          surname: 'D',
        },
      ]);

      expect(result).toEqual(
        expect.objectContaining({
          mags1Title: 'Mr',
          mags1FirstName: 'One',
          mags1Surname: 'A',
          mags2Title: 'Mrs',
          mags2FirstName: 'Two',
          mags2Surname: 'B',
          mags3Title: 'Miss',
          mags3FirstName: 'Three',
          mags3Surname: 'C',
        }),
      );

      expect(result).not.toEqual(
        expect.objectContaining({
          mags4Title: expect.anything(),
        }),
      );
    });

    it('maps both magistrates and clerk in one patch', () => {
      const result = officialsToFormPatch([
        {
          type: OfficialType.MAGISTRATE,
          title: 'mr',
          forename: 'John',
          surname: 'Smith',
        },
        {
          type: OfficialType.CLERK,
          title: 'other',
          forename: 'Clara',
          surname: 'Jones',
        },
      ]);

      expect(result).toEqual({
        mags1Title: 'mr',
        mags1FirstName: 'John',
        mags1Surname: 'Smith',
        officialTitle: 'other',
        officialFirstName: 'Clara',
        officialSurname: 'Jones',
      });
    });
  });
});
