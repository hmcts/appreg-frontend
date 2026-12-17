import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID, PLATFORM_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import {
  UpdateNotesApplicationContext,
  UpdateNotesComponent,
} from '@components/applications/update-notes/update-notes.component';
import {
  ApplicationListEntriesApi,
  ApplicationListStatus,
  BulkActionPreviewResponseDto,
  BulkActionSelectionType,
  BulkActionType,
  EntryGetDetailDto,
} from '@openapi';

describe('UpdateNotesComponent', () => {
  let fixture: ComponentFixture<UpdateNotesComponent>;
  let component: UpdateNotesComponent;

  const routeStub = {
    snapshot: {
      paramMap: convertToParamMap({
        id: 'list-1',
        entryId: 'entry-1',
      }),
    },
  };

  const entriesApiStub: jest.Mocked<
    Pick<
      ApplicationListEntriesApi,
      | 'applicationListEntryBulkActionPreview'
      | 'getApplicationListEntryFromClosedList'
      | 'updateClosedApplicationListEntry'
    >
  > = {
    applicationListEntryBulkActionPreview: jest.fn(),
    getApplicationListEntryFromClosedList: jest.fn(),
    updateClosedApplicationListEntry: jest.fn(),
  };

  const entryDetail: EntryGetDetailDto = {
    id: 'entry-1',
    listId: 'list-1',
    applicationCodeId: 123,
    applicationCode: 'MX99010',
    numberOfRespondents: 1,
    notes: 'Existing application notes',
    lodgementDate: '2026-06-01',
  };

  const navigationContext: UpdateNotesApplicationContext = {
    id: 'entry-1',
    sequenceNumber: 2,
    applicant: 'Mrs Sam Smith Test Person',
    date: '2025-04-23',
    fee: 'Yes',
    respondent: 'Mr John Smith',
    resulted: 'No',
    title: 'Application for a private prosecution summons',
  };

  const applicationSummary: BulkActionPreviewResponseDto = {
    action: BulkActionType.UPDATE_NOTES,
    limit: 1050,
    selectedCount: 1,
    eligibleCount: 1,
    ineligibleCount: 0,
    entryIds: ['entry-1'],
    entries: [
      {
        id: 'entry-1',
        listId: 'list-1',
        applicant: { organisation: { name: 'Test applicant organisation' } },
        respondent: { organisation: { name: 'Test respondent organisation' } },
        applicationTitle: 'Test application title',
        date: '2026-06-02',
        isFeeRequired: true,
        isResulted: false,
        status: ApplicationListStatus.CLOSED,
      },
    ],
  };

  async function configureTestBed(platform: 'browser' | 'server') {
    await TestBed.configureTestingModule({
      imports: [UpdateNotesComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: routeStub },
        { provide: ApplicationListEntriesApi, useValue: entriesApiStub },
        { provide: LOCALE_ID, useValue: 'en-GB' },
        { provide: PLATFORM_ID, useValue: platform },
      ],
    }).compileComponents();
  }

  beforeEach(async () => {
    entriesApiStub.getApplicationListEntryFromClosedList.mockReturnValue(
      of(entryDetail),
    );
    entriesApiStub.updateClosedApplicationListEntry.mockReturnValue(of({}));
    history.replaceState({ updateNotesApplication: navigationContext }, '');

    await configureTestBed('browser');
    fixture = TestBed.createComponent(UpdateNotesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('renders the server shell without fetching notes or a preview', async () => {
    TestBed.resetTestingModule();
    await configureTestBed('server');
    entriesApiStub.getApplicationListEntryFromClosedList.mockClear();
    history.replaceState({}, '');

    const serverVisit = TestBed.createComponent(UpdateNotesComponent);
    serverVisit.detectChanges();

    const page = serverVisit.nativeElement as HTMLElement;
    expect(page.querySelector('h1')?.textContent).toContain(
      'Update application notes',
    );
    expect(page.querySelector<HTMLButtonElement>('form button')?.disabled).toBe(
      true,
    );
    expect(page.querySelector('app-error-summary')).toBeNull();
    expect(
      entriesApiStub.getApplicationListEntryFromClosedList,
    ).not.toHaveBeenCalled();
    expect(
      entriesApiStub.applicationListEntryBulkActionPreview,
    ).not.toHaveBeenCalled();
  });

  it('loads notes and the full application summary when the link opens in a new tab', () => {
    history.replaceState({}, '');
    entriesApiStub.getApplicationListEntryFromClosedList.mockClear();
    const summary = new Subject<BulkActionPreviewResponseDto>();
    entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
      summary,
    );

    const directVisit = TestBed.createComponent(UpdateNotesComponent);
    directVisit.detectChanges();
    const page = directVisit.nativeElement as HTMLElement;
    const save = page.querySelector<HTMLButtonElement>('form button');
    expect(save?.disabled).toBe(true);

    expect(
      entriesApiStub.getApplicationListEntryFromClosedList,
    ).toHaveBeenCalledTimes(1);
    expect(
      entriesApiStub.getApplicationListEntryFromClosedList,
    ).toHaveBeenCalledWith({
      listId: 'list-1',
      entryId: 'entry-1',
    });
    expect(
      entriesApiStub.applicationListEntryBulkActionPreview,
    ).toHaveBeenCalledWith({
      listId: 'list-1',
      applicationListEntryBulkActionPreviewRequestDto: {
        action: BulkActionType.UPDATE_NOTES,
        selection: {
          selectionType: BulkActionSelectionType.IDS,
          entryIds: ['entry-1'],
        },
      },
    });

    summary.next(applicationSummary);
    summary.complete();
    directVisit.detectChanges();

    expect(directVisit.componentInstance.hasLoadedEntry()).toBe(true);
    expect(
      directVisit.componentInstance.form.controls.applicationNotes.value,
    ).toBe(entryDetail.notes);
    const renderedRows = Array.from(page.querySelectorAll('table tr'), (row) =>
      Array.from(row.cells, (cell) => cell.textContent?.trim()),
    );
    expect(renderedRows).toEqual([
      ['Applicant', 'Test applicant organisation'],
      ['Respondent', 'Test respondent organisation'],
      ['Application code', entryDetail.applicationCode],
      ['Application title', 'Test application title'],
      ['Date', '2 Jun 2026'],
      ['Fee', 'Yes'],
      ['Resulted', 'No'],
    ]);
    expect(save?.disabled).toBe(false);
  });

  it('disables saving when the requested entry is missing from the summary', () => {
    history.replaceState(
      {
        updateNotesApplication: { ...navigationContext, id: 'different-entry' },
      },
      '',
    );
    entriesApiStub.applicationListEntryBulkActionPreview.mockReturnValueOnce(
      of({
        ...applicationSummary,
        entryIds: ['different-entry'],
        entries: [{ ...applicationSummary.entries[0], id: 'different-entry' }],
      }),
    );

    const directVisit = TestBed.createComponent(UpdateNotesComponent);
    directVisit.detectChanges();
    const directComponent = directVisit.componentInstance;
    directComponent.form.controls.additionalNotes.setValue('Additional notes');
    directComponent.onSaveAdditionalNotes();

    expect(directComponent.context()).toBeNull();
    expect(directComponent.errorSummaryItems()).toEqual([
      { text: 'Unable to load application notes' },
    ]);
    expect(
      entriesApiStub.updateClosedApplicationListEntry,
    ).not.toHaveBeenCalled();
  });

  it('loads route ids, selected application context and existing application notes', () => {
    expect(component.listId).toBe('list-1');
    expect(component.entryId).toBe('entry-1');
    expect(
      entriesApiStub.getApplicationListEntryFromClosedList,
    ).toHaveBeenCalledWith({
      listId: 'list-1',
      entryId: 'entry-1',
    });
    expect(component.context()).toEqual({
      ...navigationContext,
      applicationCode: 'MX99010',
    });
    expect(
      entriesApiStub.applicationListEntryBulkActionPreview,
    ).not.toHaveBeenCalled();
    expect(component.applicationContextRows()).toEqual([
      { label: 'Applicant', value: 'Mrs Sam Smith Test Person' },
      { label: 'Respondent', value: 'Mr John Smith' },
      { label: 'Application code', value: 'MX99010' },
      {
        label: 'Application title',
        value: 'Application for a private prosecution summons',
      },
      { label: 'Date', value: '2025-04-23', format: 'date' },
      { label: 'Fee', value: 'Yes' },
      { label: 'Resulted', value: 'No' },
    ]);
    expect(component.form.getRawValue()).toEqual({
      applicationNotes: 'Existing application notes',
      additionalNotes: '',
    });
    expect(component.form.controls.applicationNotes.disabled).toBe(true);
    expect(component.additionalNotesCharacterLimit()).toBe(2973);
  });

  it.each([undefined, { name: 'Synthetic organisation' }])(
    'replaces stale personal context for standard applicants (%o)',
    (organisation) => {
      entriesApiStub.getApplicationListEntryFromClosedList.mockReturnValue(
        of({
          ...entryDetail,
          standardApplicantCode: 'SA001',
          applicant: {
            organisation,
            person: { name: { firstName: 'Synthetic', lastName: 'Person' } },
          },
        }),
      );
      const freshFixture = TestBed.createComponent(UpdateNotesComponent);
      freshFixture.detectChanges();
      expect(freshFixture.componentInstance.context()?.applicant).toBe(
        organisation?.name ?? 'SA001',
      );
      expect(freshFixture.nativeElement.textContent).not.toContain(
        navigationContext.applicant,
      );
      freshFixture.destroy();
    },
  );

  it('shows the selected application context in a table', () => {
    const element = fixture.nativeElement as HTMLElement;
    const rows = Array.from(
      element.querySelectorAll<HTMLTableRowElement>('.govuk-table__row'),
    ).map((row) =>
      Array.from(row.children).map((cell) => cell.textContent?.trim()),
    );

    expect(
      element.querySelector('.govuk-table__caption')?.textContent?.trim(),
    ).toBe('Selected application');
    expect(rows).toEqual([
      ['Applicant', 'Mrs Sam Smith Test Person'],
      ['Respondent', 'Mr John Smith'],
      ['Application code', 'MX99010'],
      ['Application title', 'Application for a private prosecution summons'],
      ['Date', '23 Apr 2025'],
      ['Fee', 'Yes'],
      ['Resulted', 'No'],
    ]);
  });

  it.each([undefined, null, '', ' \n '])(
    'shows the empty state without an existing-notes box for notes %p',
    (notes) => {
      entriesApiStub.getApplicationListEntryFromClosedList.mockReturnValue(
        of({ ...entryDetail, notes } as EntryGetDetailDto),
      );
      const freshFixture = TestBed.createComponent(UpdateNotesComponent);
      freshFixture.detectChanges();
      const element = freshFixture.nativeElement as HTMLElement;

      expect(
        freshFixture.componentInstance.additionalNotesCharacterLimit(),
      ).toBe(3000);
      expect(
        freshFixture.componentInstance.form.controls.applicationNotes.value,
      ).toBe('');

      expect(element.textContent).toContain(
        'There are no existing application notes.',
      );
      expect(element.querySelector('#application-notes')).toBeNull();
      expect(
        element.querySelector('label[for="application-notes"]'),
      ).toBeNull();
      expect(
        element.querySelector<HTMLTextAreaElement>(
          'textarea[name="additionalNotes"]',
        )?.disabled,
      ).toBe(false);
    },
  );

  it('shows existing notes without the empty-state message', () => {
    const element = fixture.nativeElement as HTMLElement;
    const notes = element.querySelector<HTMLTextAreaElement>(
      'textarea[name="applicationNotes"]',
    );

    expect(notes?.value).toBe(entryDetail.notes);
    expect(notes?.disabled).toBe(true);
    expect(element.textContent).not.toContain(
      'There are no existing application notes.',
    );
  });

  it('preserves formatting and counts whitespace in non-empty notes', () => {
    const notes = ' \n Existing note\n ';
    entriesApiStub.getApplicationListEntryFromClosedList.mockReturnValue(
      of({ ...entryDetail, notes }),
    );
    const freshFixture = TestBed.createComponent(UpdateNotesComponent);
    freshFixture.detectChanges();

    expect(
      freshFixture.componentInstance.form.controls.applicationNotes.value,
    ).toBe(notes);
    expect(freshFixture.componentInstance.additionalNotesCharacterLimit()).toBe(
      3000 - notes.length - 1,
    );
  });

  it('accepts a 3000-character first note after whitespace-only notes without adding a separator', () => {
    entriesApiStub.getApplicationListEntryFromClosedList.mockReturnValue(
      of({ ...entryDetail, notes: ' \n ' }),
    );
    entriesApiStub.updateClosedApplicationListEntry.mockReturnValue(of({}));
    const freshFixture = TestBed.createComponent(UpdateNotesComponent);
    freshFixture.detectChanges();
    const freshComponent = freshFixture.componentInstance;
    const additionalNotes = 'a'.repeat(3000);
    freshComponent.form.controls.additionalNotes.setValue(additionalNotes);

    freshComponent.onSaveAdditionalNotes();
    freshFixture.detectChanges();

    expect(
      entriesApiStub.updateClosedApplicationListEntry,
    ).toHaveBeenCalledWith(
      {
        listId: 'list-1',
        entryId: 'entry-1',
        entryUpdateClosedDto: { additionalNotes },
      },
      'body',
      false,
      { transferCache: false },
    );
    expect(freshComponent.form.controls.applicationNotes.value).toBe(
      additionalNotes,
    );
    expect(freshComponent.additionalNotesCharacterLimit()).toBe(0);
    expect(
      (
        freshFixture.nativeElement as HTMLElement
      ).querySelector<HTMLTextAreaElement>('textarea[name="applicationNotes"]')
        ?.value,
    ).toBe(additionalNotes);
  });

  it('normalizes whitespace-only notes returned after saving', () => {
    entriesApiStub.updateClosedApplicationListEntry.mockReturnValue(
      of({ notes: ' \n ' }),
    );

    component.onSaveAdditionalNotes();
    fixture.detectChanges();

    expect(component.form.controls.applicationNotes.value).toBe('');
    expect(component.additionalNotesCharacterLimit()).toBe(3000);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'There are no existing application notes.',
    );
  });

  it('waits for a successful load before showing the empty state', () => {
    const entryResponse = new Subject<EntryGetDetailDto>();
    entriesApiStub.getApplicationListEntryFromClosedList.mockReturnValue(
      entryResponse,
    );
    const freshFixture = TestBed.createComponent(UpdateNotesComponent);
    freshFixture.detectChanges();
    const element = freshFixture.nativeElement as HTMLElement;

    expect(element.textContent).not.toContain(
      'There are no existing application notes.',
    );
    expect(element.querySelector('#application-notes')).toBeNull();

    entryResponse.next({ ...entryDetail, notes: '' });
    freshFixture.detectChanges();

    expect(element.textContent).toContain(
      'There are no existing application notes.',
    );
    entryResponse.complete();
  });

  it.each([{}, { notes: 'First application note' }])(
    'replaces the empty state with notes after the first save with response %p',
    (response) => {
      entriesApiStub.getApplicationListEntryFromClosedList.mockReturnValue(
        of({ ...entryDetail, notes: '' }),
      );
      entriesApiStub.updateClosedApplicationListEntry.mockReturnValue(
        of(response),
      );
      const freshFixture = TestBed.createComponent(UpdateNotesComponent);
      freshFixture.detectChanges();
      const freshComponent = freshFixture.componentInstance;
      const element = freshFixture.nativeElement as HTMLElement;
      expect(element.textContent).toContain(
        'There are no existing application notes.',
      );

      freshComponent.form.controls.additionalNotes.setValue(
        'First application note',
      );
      element.querySelector<HTMLButtonElement>('button.govuk-button')?.click();
      freshFixture.detectChanges();

      expect(element.textContent).not.toContain(
        'There are no existing application notes.',
      );
      expect(
        element.querySelector<HTMLTextAreaElement>(
          'textarea[name="applicationNotes"]',
        )?.value,
      ).toBe('First application note');
      expect(freshComponent.form.controls.additionalNotes.value).toBe('');
      expect(freshComponent.additionalNotesCharacterLimit()).toBe(2977);
    },
  );

  it('omits selected application context rows when values are not provided', () => {
    component.context.set({
      id: 'entry-1',
      applicant: 'Mrs Sam Smith Test Person',
      respondent: null,
      title: '',
      date: ' ',
      fee: 'No',
      resulted: null,
    });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const rows = Array.from(
      element.querySelectorAll<HTMLTableRowElement>('.govuk-table__row'),
    ).map((row) =>
      Array.from(row.children).map((cell) => cell.textContent?.trim()),
    );

    expect(rows).toEqual([
      ['Applicant', 'Mrs Sam Smith Test Person'],
      ['Fee', 'No'],
    ]);
  });

  it('shows the character counter only for Additional Notes', () => {
    const element = fixture.nativeElement as HTMLElement;
    const additionalNotes = element.querySelector<HTMLTextAreaElement>(
      'textarea[name="additionalNotes"]',
    );

    expect(element.querySelector('#application-notes-hint')).toBeNull();
    expect(
      element
        .querySelector('#application-notes')
        ?.getAttribute('aria-describedby'),
    ).toBeNull();
    expect(additionalNotes?.maxLength).toBe(2973);
    expect(
      element.querySelector('#additional-notes-hint')?.textContent,
    ).toContain('You can enter up to 2973 characters');
    expect(
      element.querySelector('#additional-notes-hint + .govuk-hint')
        ?.textContent,
    ).toContain('You have 2973 characters remaining');
  });

  it('links breadcrumbs and cancel action back to Applications', () => {
    const element = fixture.nativeElement as HTMLElement;
    const breadcrumbLinks = Array.from(
      element.querySelectorAll<HTMLAnchorElement>('.govuk-breadcrumbs__link'),
    );
    const cancelLink = Array.from(
      element.querySelectorAll<HTMLAnchorElement>('a.govuk-link'),
    ).find((link) => link.textContent?.trim() === 'Cancel');

    expect(breadcrumbLinks).toHaveLength(1);
    expect(breadcrumbLinks[0].textContent?.trim()).toBe('Applications');
    expect(breadcrumbLinks[0].getAttribute('href')).toBe('/applications');
    expect(cancelLink?.getAttribute('href')).toBe('/applications');
  });

  it('navigates back to Applications without loading notes when route ids are missing', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const originalParamMap = routeStub.snapshot.paramMap;

    try {
      routeStub.snapshot.paramMap = convertToParamMap({});
      entriesApiStub.getApplicationListEntryFromClosedList.mockClear();

      const freshFixture = TestBed.createComponent(UpdateNotesComponent);
      freshFixture.detectChanges();

      expect(navigateSpy).toHaveBeenCalledWith(['/applications']);
      expect(
        entriesApiStub.getApplicationListEntryFromClosedList,
      ).not.toHaveBeenCalled();
    } finally {
      routeStub.snapshot.paramMap = originalParamMap;
    }
  });

  it('shows an error summary item when application notes cannot be loaded', async () => {
    entriesApiStub.getApplicationListEntryFromClosedList.mockReturnValue(
      throwError(() => new Error('load failed')),
    );

    const freshFixture = TestBed.createComponent(UpdateNotesComponent);
    const freshComponent = freshFixture.componentInstance;
    freshFixture.detectChanges();
    await freshFixture.whenStable();

    expect(freshComponent.errorSummaryItems()).toEqual([
      { text: 'Unable to load application notes' },
    ]);
    expect(
      (freshFixture.nativeElement as HTMLElement).textContent,
    ).not.toContain('There are no existing application notes.');
  });

  it('saves additional notes using the closed entry update endpoint', () => {
    component.form.controls.additionalNotes.setValue('Court admin note');

    component.onSaveAdditionalNotes();

    expect(
      entriesApiStub.updateClosedApplicationListEntry,
    ).toHaveBeenCalledWith(
      {
        listId: 'list-1',
        entryId: 'entry-1',
        entryUpdateClosedDto: {
          additionalNotes: 'Court admin note',
        },
      },
      'body',
      false,
      { transferCache: false },
    );
    expect(component.errorSummaryItems()).toEqual([]);
    expect(component.successMessage()).toBe(
      'Application entry updated successfully',
    );
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('app-success-banner')
        ?.textContent,
    ).toContain('Additional application notes have been added successfully');
    expect(component.form.getRawValue()).toEqual({
      applicationNotes: 'Existing application notes Court admin note',
      additionalNotes: '',
    });
    expect(component.isSubmitting()).toBe(false);
  });

  it('uses returned notes from the save response when available', () => {
    entriesApiStub.updateClosedApplicationListEntry.mockReturnValue(
      of({ notes: 'Updated notes returned by API' }),
    );
    component.form.controls.additionalNotes.setValue('Court admin note');

    component.onSaveAdditionalNotes();

    expect(component.form.getRawValue()).toEqual({
      applicationNotes: 'Updated notes returned by API',
      additionalNotes: '',
    });
    expect(component.additionalNotesCharacterLimit()).toBe(2970);
    expect(component.form.controls.additionalNotes.pristine).toBe(true);
    expect(component.form.controls.additionalNotes.touched).toBe(false);
  });

  it('does not save when additional notes exceed the remaining character limit', () => {
    component.form.controls.additionalNotes.setValue(
      'a'.repeat(component.additionalNotesCharacterLimit() + 1),
    );

    component.onSaveAdditionalNotes();

    expect(
      entriesApiStub.updateClosedApplicationListEntry,
    ).not.toHaveBeenCalled();
    expect(component.errorSummaryItems()).toEqual([
      {
        id: 'additional-notes',
        href: '#additional-notes',
        text: 'Additional notes must be 2973 characters or fewer',
      },
    ]);
    expect(component.isAdditionalNotesInvalid()).toBe(true);
  });

  it.each([
    [404, 'Application list entry not found'],
    [409, 'Application list entry cannot be updated in its current state'],
    [500, 'Unable to save notes. Please try again later'],
  ])('shows a mapped save error for HTTP %s', (status, message) => {
    entriesApiStub.updateClosedApplicationListEntry.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status,
          }),
      ),
    );

    component.form.controls.additionalNotes.setValue('Court admin note');
    component.onSaveAdditionalNotes();

    expect(component.successMessage()).toBeNull();
    expect(component.errorSummaryItems()).toEqual([{ text: message }]);
    expect(component.isSubmitting()).toBe(false);
  });
});
