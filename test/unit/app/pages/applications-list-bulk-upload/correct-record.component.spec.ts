import { ComponentFixture, TestBed } from '@angular/core/testing';
import { axe } from 'jest-axe';

import { CorrectRecordComponent } from '@components/applications-list-detail/applications-list-bulk-upload/correct-record/correct-record.component';

describe('CorrectRecordComponent', () => {
  let fixture: ComponentFixture<CorrectRecordComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CorrectRecordComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(CorrectRecordComponent);
    fixture.componentRef.setInput('rowNumber', 2);
    fixture.componentRef.setInput('fields', [
      {
        column: 0,
        header: 'APPLICATION_CODE',
        label: 'Application code',
        value: 'BAD',
        messages: ['Check the code'],
        groupMessages: [],
        editable: true,
      },
      {
        column: 1,
        header: 'EXTRA',
        label: 'Extra',
        value: 'Unchanged',
        messages: [],
        groupMessages: [],
        editable: false,
      },
    ]);
    fixture.detectChanges();
  });

  it('places the linked error summary before the page heading', () => {
    const element: HTMLElement = fixture.nativeElement;
    const summary = element.querySelector('app-error-summary')!;
    const heading = element.querySelector('#correct-record-heading')!;
    expect(
      summary.compareDocumentPosition(heading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(summary.querySelector('a[href="#csv-field-0"]')).not.toBeNull();
  });

  it('saves a draft without altering readonly fields or submitting an upload', () => {
    const saved = jest.fn();
    fixture.componentInstance.saveRecord.subscribe(saved);
    const textarea = fixture.nativeElement.querySelector(
      'textarea',
    ) as HTMLTextAreaElement;
    textarea.value = 'FIXED';
    textarea.dispatchEvent(new Event('input'));
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { cancelable: true }));
    expect(saved).toHaveBeenCalledWith(new Map([[0, 'FIXED']]));
    expect(fixture.nativeElement.querySelectorAll('textarea')).toHaveLength(1);
    expect(fixture.componentInstance.fields()[0].value).toBe('BAD');
  });

  it('retains error styling and its message while a correction awaits revalidation', () => {
    const element: HTMLElement = fixture.nativeElement;
    const textarea = element.querySelector('textarea')!;
    textarea.value = 'CHANGED';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(textarea.classList.contains('govuk-textarea--error')).toBe(true);
    expect(textarea.closest('.govuk-form-group--error')).not.toBeNull();
    expect(element.querySelector('#csv-error-0')?.textContent).toContain(
      'Check the code',
    );
    expect(element.querySelector('a[href="#csv-field-0"]')).not.toBeNull();
  });

  it('presents respondent errors once per group, retaining specific contact errors and accessible editing', async () => {
    fixture.componentRef.setInput('fields', [
      {
        column: 0,
        header: 'RESP_NAME_ORG',
        label: 'Respondent organisation name',
        value: '',
        editable: true,
        messages: [],
        groupMessages: ['Check respondent identity'],
      },
      {
        column: 1,
        header: 'RESP_FIRST_NAME',
        label: 'Respondent first name',
        value: '',
        editable: true,
        messages: [],
        groupMessages: ['Check respondent identity'],
      },
      {
        column: 2,
        header: 'RESP_POSTCODE',
        label: 'Respondent postcode',
        value: 'invalid',
        editable: true,
        messages: ['Invalid postcode'],
        groupMessages: ['Check respondent identity'],
      },
    ]);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('app-error-summary a')).toHaveLength(2);
    expect(
      element.querySelector('a[href="#csv-respondent-details"]'),
    ).not.toBeNull();
    expect(element.querySelectorAll('#csv-respondent-error')).toHaveLength(1);
    expect(element.querySelector('#csv-error-0')).toBeNull();
    expect(element.querySelector('#csv-error-2')?.textContent).toContain(
      'Invalid postcode',
    );
    expect(element.querySelectorAll('textarea')).toHaveLength(3);
    const saved = jest.fn();
    fixture.componentInstance.saveRecord.subscribe(saved);
    const textarea = element.querySelector('textarea')!;
    textarea.value = 'Example organisation';
    textarea.dispatchEvent(new Event('input'));
    fixture.componentInstance.save();
    expect(saved).toHaveBeenCalledWith(new Map([[0, 'Example organisation']]));
    expect((await axe(element)).violations).toEqual([]);
  });

  it('Cancel requests cancellation without saving the draft', () => {
    const saved = jest.fn();
    const cancelled = jest.fn();
    fixture.componentInstance.saveRecord.subscribe(saved);
    fixture.componentInstance.cancelEdit.subscribe(cancelled);
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    );
    buttons.find((button) => button.textContent?.trim() === 'Cancel')?.click();
    expect(cancelled).toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
  });

  it('links validation messages to labelled fields and has no detected accessibility violations', async () => {
    const link = fixture.nativeElement.querySelector('a[href="#csv-field-0"]');
    expect(link).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('label[for="csv-field-0"]'),
    ).not.toBeNull();
    const result = await axe(fixture.nativeElement);
    expect(result.violations).toEqual([]);
  });
});
