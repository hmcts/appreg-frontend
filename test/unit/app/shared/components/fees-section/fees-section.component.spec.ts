import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  FormControl,
  FormGroup,
  FormGroupDirective,
  ReactiveFormsModule,
} from '@angular/forms';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';

import { SuggestionsFacade } from '@components/applications-list-form/facade/applications-list-form.facade';
import { FeesSectionComponent } from '@components/fees-section/fees-section.component';
import { JobStatus, JobType, ReportsApi } from '@openapi';
import { ReferenceDataFacade } from '@services/reference-data.facade';

describe('FeesSectionComponent', () => {
  let component: FeesSectionComponent;
  let fixture: ComponentFixture<FeesSectionComponent>;
  let group: FormGroup;
  let suggestions: SuggestionsFacade;
  let createFeesReport: jest.Mock;

  beforeEach(async () => {
    createFeesReport = jest.fn(() =>
      of({
        id: 'job-id',
        type: JobType.FEES_REPORT,
        status: JobStatus.RECEIVED,
      }),
    );

    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, FeesSectionComponent],
      providers: [
        { provide: ReportsApi, useValue: { createFeesReport } },
        {
          provide: ReferenceDataFacade,
          useValue: {
            standardApplicants: () => [
              { code: 'ORG01', name: 'Example Organisation' },
              { code: 'ORG01', name: 'Example Organisation' },
              { code: 'OTHER', name: 'ORG01 Services' },
            ],
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FeesSectionComponent);
    component = fixture.componentInstance;

    group = new FormGroup({
      dateFrom: new FormControl(null),
      dateTo: new FormControl(null),
      standardApplicantCode: new FormControl(''),
      surnameOrOrg: new FormControl(''),
      court: new FormControl(''),
      otherLocation: new FormControl(''),
      cja: new FormControl(''),
    });

    suggestions = {
      courthouseSearch: jest.fn(() => ''),
      setCourthouseSearch: jest.fn(),
      filteredCourthouses: jest.fn(() => []),
      onCourthouseInputChange: jest.fn(),
      selectCourthouse: jest.fn(),
      cjaSearch: jest.fn(() => ''),
      setCjaSearch: jest.fn(),
      filteredCja: jest.fn(() => []),
      onCjaInputChange: jest.fn(),
      selectCja: jest.fn(),
    };

    fixture.componentRef.setInput('group', group);
    fixture.componentRef.setInput('suggestions', suggestions);
    fixture.componentRef.setInput('errorMap', {});

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should expose the provided FormGroup via the "group" input', () => {
    expect(component.group()).toBe(group);
  });

  it('renders the "Fees" heading', () => {
    const el: HTMLElement = fixture.nativeElement;
    const heading = el.querySelector('h2.govuk-heading-l');
    expect(heading).toBeTruthy();
    expect(heading?.textContent?.trim()).toBe('Fees');
  });

  it('binds the provided FormGroup to the shared and section fields', () => {
    const formGroups = fixture.debugElement
      .queryAll(By.directive(FormGroupDirective))
      .map((el) => el.injector.get(FormGroupDirective).form)
      .filter((form) => form === group);

    expect(formGroups).toHaveLength(3);
  });

  it('renders two app-date-input components', () => {
    const dateInputs = fixture.debugElement.queryAll(By.css('app-date-input'));
    expect(dateInputs).toHaveLength(2);
  });

  it('renders two app-text-input components', () => {
    const textInputs = fixture.debugElement.queryAll(By.css('app-text-input'));
    expect(textInputs).toHaveLength(2);
  });

  it('filters standard applicant codes and updates the form on typing, selection, and reset', () => {
    const el: HTMLElement = fixture.nativeElement;
    const input = el.querySelector<HTMLInputElement>(
      '#standard-applicant-code',
    )!;
    const control = group.get('standardApplicantCode')!;

    input.focus();
    input.value = 'org';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(control.value).toBe('org');
    const options = el.querySelectorAll<HTMLElement>(
      '#standard-applicant-code-listbox [role="option"]',
    );
    expect(Array.from(options, (option) => option.textContent?.trim())).toEqual(
      ['ORG01'],
    );
    options[0].click();
    fixture.detectChanges();

    expect(input.value).toBe('ORG01');
    expect(control.value).toBe('ORG01');

    group.reset();
    fixture.detectChanges();

    expect(input.value).toBe('');
    expect(el.querySelector('#standard-applicant-code-listbox')).toBeNull();
  });

  it('keeps dates and standard applicant code outside advanced filters', () => {
    const details = fixture.nativeElement.querySelector(
      'details.govuk-details',
    ) as HTMLDetailsElement;
    const dateInputs = fixture.nativeElement.querySelectorAll(
      'app-date-input',
    ) as NodeListOf<HTMLElement>;
    const applicantCode = fixture.nativeElement.querySelector(
      'app-suggestions[formControlName="standardApplicantCode"]',
    ) as HTMLElement;

    expect(details).toBeTruthy();
    expect(dateInputs).toHaveLength(2);
    expect(applicantCode).toBeTruthy();
    expect(details.contains(dateInputs[0])).toBe(false);
    expect(details.contains(dateInputs[1])).toBe(false);
    expect(details.contains(applicantCode)).toBe(false);
    expect(
      Boolean(
        dateInputs[1].compareDocumentPosition(applicantCode) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      Boolean(
        applicantCode.compareDocumentPosition(details) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });

  it('renders remaining fees fields inside advanced filters', () => {
    const details = fixture.nativeElement.querySelector(
      'details.govuk-details',
    ) as HTMLDetailsElement;
    const surnameOrOrg = fixture.nativeElement.querySelector(
      'app-text-input[formControlName="surnameOrOrg"]',
    ) as HTMLElement;
    const court = fixture.nativeElement.querySelector(
      'app-suggestions[formControlName="court"]',
    ) as HTMLElement;
    const cja = fixture.nativeElement.querySelector(
      'app-suggestions[formControlName="cja"]',
    ) as HTMLElement;
    const otherLocation = fixture.nativeElement.querySelector(
      'app-text-input[formControlName="otherLocation"]',
    ) as HTMLElement;

    expect(details).toBeTruthy();
    expect(surnameOrOrg).toBeTruthy();
    expect(court).toBeTruthy();
    expect(cja).toBeTruthy();
    expect(otherLocation).toBeTruthy();
    expect(details.contains(surnameOrOrg)).toBe(true);
    expect(details.contains(court)).toBe(true);
    expect(details.contains(cja)).toBe(true);
    expect(details.contains(otherLocation)).toBe(true);
    expect(
      Boolean(
        surnameOrOrg.compareDocumentPosition(court) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      Boolean(
        court.compareDocumentPosition(cja) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });

  it('has a suggestion input bound to the "cja" control', () => {
    const cjaInput = fixture.debugElement.query(
      By.css('app-suggestions[formControlName="cja"]'),
    );
    expect(cjaInput).toBeTruthy();
  });
});
