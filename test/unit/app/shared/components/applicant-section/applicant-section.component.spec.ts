import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { Subject, of, throwError } from 'rxjs';

import { AlertComponent } from '@components/alert/alert.component';
import { ApplicantSectionComponent } from '@components/applicant-section/applicant-section.component';
import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { SelectInputComponent } from '@components/select-input/select-input.component';
import { StandardApplicantPage, StandardApplicantsApi } from '@openapi';
import { ApplicantType } from '@shared-types/applications-list-entry-create/application-list-entry-form';

@Component({ selector: 'app-person-section', standalone: true, template: '' })
class MockPersonSectionComponent {
  readonly group = input.required<FormGroup>();
  readonly scopeId = input<string>();
  readonly titleOptions = input<unknown[]>();
  readonly submitted = input(false);
  readonly errors = input<unknown[]>();
}

@Component({
  selector: 'app-organisation-section',
  standalone: true,
  template: '',
})
class MockOrganisationSectionComponent {
  readonly group = input.required<FormGroup>();
  readonly scopeId = input<string>();
  readonly submitted = input(false);
  readonly errors = input<unknown[]>();
}

@Component({
  selector: 'app-standard-applicant-select',
  standalone: true,
  template: '',
})
class MockStandardApplicantSelectComponent {
  readonly selectedId = input<number | null>(null);
  readonly selectedCode = input<string | null>(null);
  readonly initialCodeFilter = input<string | null>(null);
  readonly selectedApplicantSummaryChange = output<unknown>();
  readonly selectedCodeChange = output<string | null>();
  readonly searchErrorsChange = output<unknown[]>();
}

describe('ApplicantSectionComponent', () => {
  let component: ApplicantSectionComponent;
  let fixture: ComponentFixture<ApplicantSectionComponent>;
  let fb: FormBuilder;
  let getStandardApplicants: jest.Mock;

  const buildForm = (fb: FormBuilder) =>
    fb.group({
      applicantType: fb.control<ApplicantType>('person'),
      standardApplicantCode: fb.control<string | null>(null),
    });

  beforeEach(async () => {
    getStandardApplicants = jest.fn().mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 100,
        totalElements: 1,
        totalPages: 1,
        elementsOnPage: 1,
        content: [
          {
            standardApplicantId: 10,
            code: 'SA-123',
            name: 'Current organisation',
            startDate: '2025-01-01',
            endDate: null,
          },
        ],
      } satisfies StandardApplicantPage),
    );
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, ApplicantSectionComponent],
      providers: [
        { provide: StandardApplicantsApi, useValue: { getStandardApplicants } },
      ],
    })
      .overrideComponent(ApplicantSectionComponent, {
        set: {
          imports: [
            ReactiveFormsModule,
            AlertComponent,
            SelectInputComponent,
            HelpDetailsComponent,
            MockPersonSectionComponent,
            MockOrganisationSectionComponent,
            MockStandardApplicantSelectComponent,
          ],
        },
      })
      .compileComponents();

    fb = TestBed.inject(FormBuilder);

    fixture = TestBed.createComponent(ApplicantSectionComponent);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('form', buildForm(fb));
    fixture.componentRef.setInput('personGroup', fb.group({}));
    fixture.componentRef.setInput('organisationGroup', fb.group({}));
    fixture.componentRef.setInput('applicantType', 'person');

    fixture.detectChanges();
  });

  it('creates', () => {
    expect(component).toBeTruthy();
  });

  it('renders the applicant type select wrapper', () => {
    expect(fixture.debugElement.query(By.css('app-select-input'))).toBeTruthy();
  });

  it('shows person section when applicantType is person', () => {
    fixture.componentRef.setInput('applicantType', 'person');
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('app-person-section')),
    ).toBeTruthy();
    expect(
      fixture.debugElement.query(By.css('app-organisation-section')),
    ).toBeNull();
    expect(
      fixture.debugElement.query(By.css('app-standard-applicant-select')),
    ).toBeNull();
  });

  it('shows organisation section when applicantType is org', () => {
    fixture.componentRef.setInput('applicantType', 'org');
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('app-organisation-section')),
    ).toBeTruthy();
    expect(fixture.debugElement.query(By.css('app-person-section'))).toBeNull();
    expect(
      fixture.debugElement.query(By.css('app-standard-applicant-select')),
    ).toBeNull();
  });

  it('shows standard applicant select when applicantType is standard', () => {
    fixture.componentRef.setInput('applicantType', 'standard');
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('app-standard-applicant-select')),
    ).toBeTruthy();
    expect(fixture.debugElement.query(By.css('app-person-section'))).toBeNull();
    expect(
      fixture.debugElement.query(By.css('app-organisation-section')),
    ).toBeNull();
  });

  it('passes the saved record ID to the selector without changing the saved heading', () => {
    fixture.componentRef.setInput('applicantType', 'standard');
    fixture.componentRef.setInput('selectedStandardApplicantCode', 'SA-123');
    fixture.componentRef.setInput('selectedStandardApplicantId', 10);
    fixture.componentRef.setInput('savedStandardApplicantCode', 'SA-123');
    fixture.componentRef.setInput(
      'savedStandardApplicantName',
      'Historical organisation',
    );
    fixture.detectChanges();

    const selector = fixture.debugElement.query(
      By.directive(MockStandardApplicantSelectComponent),
    );
    expect(selector.componentInstance.selectedId()).toBe(10);
    expect(selector.componentInstance.selectedCode()).toBe('SA-123');
    expect(fixture.nativeElement.textContent).toContain(
      'Historical organisation',
    );
  });

  it.each([
    ['SA-123', 'Example Org', 'SA-123 Example Org'],
    ['SA-123', null, 'SA-123'],
    [null, 'Example Org', 'Example Org'],
  ])(
    'renders the saved standard applicant with code %s and name %s',
    (code, name, expectedText) => {
      fixture.componentRef.setInput('applicantType', 'standard');
      fixture.componentRef.setInput('savedStandardApplicantCode', code);
      fixture.componentRef.setInput('savedStandardApplicantName', name);
      fixture.detectChanges();

      const tag = fixture.debugElement.query(By.css('.govuk-tag'));
      const summaryText = tag?.nativeElement.nextElementSibling?.textContent;

      expect(tag).toBeTruthy();
      expect(tag.nativeElement.textContent.trim()).toBe('Saved');
      expect(summaryText?.trim()).toBe(expectedText);
    },
  );

  it('renders the current standard applicant tag and text when current values exist', () => {
    fixture.componentRef.setInput('applicantType', 'standard');
    fixture.componentRef.setInput('currentStandardApplicantSummary', {
      code: 'SA-999',
      name: 'Current Org',
    });
    fixture.detectChanges();

    const tags = fixture.debugElement.queryAll(By.css('.govuk-tag'));
    const currentTag = tags.find((tag) =>
      tag.nativeElement.textContent.includes('Currently selected'),
    );
    const summaryText =
      currentTag?.nativeElement.closest('p')?.textContent ?? '';

    expect(currentTag).toBeTruthy();
    expect(summaryText).toContain('SA-999');
    expect(summaryText).toContain('Current Org');
  });

  it('does not render duplicate current and saved tags for the same applicant', () => {
    fixture.componentRef.setInput('applicantType', 'standard');
    fixture.componentRef.setInput('savedStandardApplicantCode', 'SA-123');
    fixture.componentRef.setInput('savedStandardApplicantName', 'Example Org');
    fixture.componentRef.setInput('currentStandardApplicantSummary', {
      code: 'SA-123',
      name: 'Example Org',
    });
    fixture.detectChanges();

    const tags = fixture.debugElement.queryAll(By.css('.govuk-tag'));

    expect(tags).toHaveLength(1);
    expect(tags[0].nativeElement.textContent).toContain('Saved');
  });

  it('renders fallback text for the saved standard applicant without a code or name', () => {
    fixture.componentRef.setInput('applicantType', 'standard');
    fixture.detectChanges();

    const tag = fixture.debugElement.query(By.css('.govuk-tag'));
    const summaryText = tag?.nativeElement.nextElementSibling?.textContent;

    expect(tag?.nativeElement.textContent.trim()).toBe('Saved');
    expect(summaryText?.trim()).toBe('No code or name found');
  });

  it('shows the historical alert when saved details are unavailable and the saved code has no current match', () => {
    getStandardApplicants.mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 100,
        totalElements: 0,
        totalPages: 0,
        elementsOnPage: 0,
        content: [],
      } satisfies StandardApplicantPage),
    );
    fixture.componentRef.setInput('applicantType', 'standard');
    fixture.componentRef.setInput('savedStandardApplicantCode', 'SA-123');
    fixture.componentRef.setInput('savedStandardApplicantId', 10);
    fixture.componentRef.setInput(
      'savedStandardApplicantDetailsUnavailable',
      true,
    );
    fixture.detectChanges();

    const alerts = fixture.debugElement.queryAll(By.directive(AlertComponent));
    expect(alerts).toHaveLength(1);
    expect(alerts[0].componentInstance.alertType()).toBe('information');
    expect(alerts[0].nativeElement.textContent).toContain(
      'The saved applicant SA-123 shown here may have been removed or a new version exists.',
    );
  });

  it.each([
    ['a newer current version', 11, true],
    ['the same saved version', 10, false],
    ['a matching code with no applicant ID', undefined, true],
  ])('checks the saved applicant against %s', (_, currentId, historical) => {
    getStandardApplicants.mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 100,
        totalElements: 1,
        totalPages: 1,
        elementsOnPage: 1,
        content: [
          {
            ...(currentId === undefined
              ? {}
              : { standardApplicantId: currentId }),
            code: 'SA-123',
            name: 'Current organisation',
            startDate: '2025-01-01',
            endDate: null,
          },
        ],
      } satisfies StandardApplicantPage),
    );
    fixture.componentRef.setInput('applicantType', 'standard');
    fixture.componentRef.setInput('savedStandardApplicantCode', 'SA-123');
    fixture.componentRef.setInput('savedStandardApplicantId', 10);
    fixture.componentRef.setInput(
      'savedStandardApplicantName',
      'Saved organisation',
    );
    fixture.detectChanges();

    expect(getStandardApplicants).toHaveBeenCalledWith(
      { code: 'SA-123', pageNumber: 0, pageSize: 100 },
      'body',
      false,
      { transferCache: true },
    );
    expect(component.historicalSavedApplicantCode()).toBe(
      historical ? 'SA-123' : null,
    );
    expect(
      fixture.nativeElement.textContent.includes('may have been removed'),
    ).toBe(historical);
  });

  it('waits for every page before deciding the saved applicant was removed', () => {
    const secondPage = new Subject<StandardApplicantPage>();
    getStandardApplicants
      .mockReturnValueOnce(
        of({
          pageNumber: 0,
          pageSize: 100,
          totalElements: 101,
          elementsOnPage: 100,
          content: [],
        } satisfies StandardApplicantPage),
      )
      .mockReturnValueOnce(secondPage);
    fixture.componentRef.setInput('savedStandardApplicantCode', 'SA-123');
    fixture.componentRef.setInput('savedStandardApplicantId', 10);
    fixture.detectChanges();
    expect(component.historicalSavedApplicantCode()).toBeNull();

    secondPage.next({
      pageNumber: 1,
      pageSize: 100,
      totalElements: 101,
      elementsOnPage: 1,
      content: [
        {
          standardApplicantId: 10,
          code: 'SA-123',
          startDate: '2025-01-01',
          endDate: null,
        },
      ],
    });
    secondPage.complete();
    fixture.detectChanges();

    expect(component.historicalSavedApplicantCode()).toBeNull();
  });

  it('does not infer a historical version when the current lookup fails', () => {
    getStandardApplicants.mockReturnValue(
      throwError(() => new Error('lookup failed')),
    );
    fixture.componentRef.setInput('savedStandardApplicantCode', 'SA-123');
    fixture.componentRef.setInput('savedStandardApplicantId', 10);
    fixture.detectChanges();

    expect(component.historicalSavedApplicantCode()).toBeNull();
  });

  it('shows the historical notice when the next lookup succeeds and finds no match', () => {
    getStandardApplicants.mockReturnValue(
      throwError(() => new Error('lookup failed')),
    );
    fixture.componentRef.setInput('applicantType', 'standard');
    fixture.componentRef.setInput('savedStandardApplicantCode', 'SA-123');
    fixture.componentRef.setInput('savedStandardApplicantId', 10);
    fixture.componentRef.setInput(
      'savedStandardApplicantDetailsUnavailable',
      true,
    );
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.directive(AlertComponent))).toBeNull();

    getStandardApplicants.mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 100,
        totalElements: 0,
        totalPages: 0,
        elementsOnPage: 0,
        content: [],
      } satisfies StandardApplicantPage),
    );
    fixture.componentRef.setInput('savedStandardApplicantCode', 'SA-456');
    fixture.detectChanges();

    const alerts = fixture.debugElement.queryAll(By.directive(AlertComponent));
    expect(alerts).toHaveLength(1);
    expect(alerts[0].componentInstance.alertType()).toBe('information');
    expect(alerts[0].nativeElement.textContent).toContain(
      'The saved applicant SA-456 shown here may have been removed or a new version exists.',
    );
  });

  it('emits updateClicked when the update button is clicked', () => {
    const spy = jest.fn();
    component.updateClicked.subscribe(spy);

    const btn = fixture.debugElement.query(By.css('#btn-update-applicant'));
    expect(btn).toBeTruthy();

    btn.nativeElement.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('does not render update button when showUpdateButton is false', () => {
    fixture.componentRef.setInput('showUpdateButton', false);
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('#btn-update-applicant')),
    ).toBeNull();
  });

  it('renders custom update button text', () => {
    fixture.componentRef.setInput('updateButtonText', 'Save applicant');
    fixture.detectChanges();

    const btn = fixture.debugElement.query(By.css('#btn-update-applicant'));
    expect(btn.nativeElement.textContent).toContain('Save applicant');
  });

  it('emits standardApplicantCodeChange when onStandardChanged is called', () => {
    const spy = jest.fn();
    component.standardApplicantCodeChange.subscribe(spy);

    component.onStandardChanged('ABC123');
    expect(spy).toHaveBeenCalledWith('ABC123');
  });

  it('emits applicantErrorsChange when standard applicant errors are relayed', () => {
    const spy = jest.fn();
    const errors = [{ id: 'code', text: 'Bad code', href: '#code' }];

    component.applicantErrorsChange.subscribe(spy);

    component.onStandardApplicantErrorsChanged(errors);
    expect(spy).toHaveBeenCalledWith(errors);
  });

  it('emits standardApplicantSummaryChange when standard applicant summary is relayed', () => {
    const spy = jest.fn();
    const summary = { code: 'SA-123', name: 'Example Org' };

    component.standardApplicantSummaryChange.subscribe(spy);

    component.onSelectedStandardApplicantSummaryChanged(summary);
    expect(spy).toHaveBeenCalledWith(summary);
  });

  it('disables update button when isUpdateDisabled is true', () => {
    fixture.componentRef.setInput('isUpdateDisabled', true);
    fixture.detectChanges();

    const btn = fixture.debugElement.query(By.css('#btn-update-applicant'));
    expect(btn.nativeElement.disabled).toBe(true);
  });
});
