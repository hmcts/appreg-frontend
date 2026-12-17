import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { axe } from 'jest-axe';
import { Subject, of, throwError } from 'rxjs';

import { DateInputComponent } from '@components/date-input/date-input.component';
import { FeesComponent } from '@components/reference-data/fees/fees.component';
import { FeePage, FeesApi } from '@openapi';

const page: FeePage = {
  pageNumber: 0,
  pageSize: 10,
  totalElements: 12,
  totalPages: 2,
  elementsOnPage: 1,
  content: [
    {
      reference: 'TEST',
      description: 'Test fee',
      amount: 1234,
      startDate: '2025-01-01',
      endDate: null,
    },
  ],
};

describe('Reference fees', () => {
  let fixture: ComponentFixture<FeesComponent>;
  let component: FeesComponent;
  const search = jest.fn();

  beforeEach(async () => {
    search.mockReset().mockReturnValue(of(page));
    await TestBed.configureTestingModule({
      imports: [FeesComponent],
      providers: [
        {
          provide: FeesApi,
          useValue: { getFees: search },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(FeesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('defaults to today in UK time and submits a date-only search', () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/London',
    }).format(new Date());
    expect(search).not.toHaveBeenCalled();
    expect(component.form.controls.date.value).toBe(today);
    expect(
      fixture.nativeElement.querySelector('legend').textContent.trim(),
    ).toBe('Active on');

    component.search();
    expect(search).toHaveBeenLastCalledWith({
      date: today,
      pageNumber: 0,
      pageSize: 10,
      sort: ['reference,asc'],
    });
  });

  it.each([
    ['', '', '', 'Enter day, month and year'],
    ['1', '', '2025', 'Enter month'],
    ['31', '2', '2025', 'Enter a valid date'],
    ['1', '1', '1899', 'Date must be between 1900 and 3000'],
    ['1', '1', '3001', 'Date must be between 1900 and 3000'],
  ])(
    'rejects %s/%s/%s with a linked date error',
    (day, month, year, message) => {
      const date = fixture.debugElement.query(By.directive(DateInputComponent))
        .componentInstance as DateInputComponent;
      date.dateForm.setValue({ day, month, year });
      component.search();
      fixture.detectChanges();
      expect(search).not.toHaveBeenCalled();
      expect(component.errors()).toContainEqual({
        id: 'date',
        href: '#active-on-day',
        text: message,
      });
      expect(
        fixture.nativeElement.querySelector('#active-on-error').textContent,
      ).toContain(message);
    },
  );

  it('submits trimmed filters through the form', () => {
    component.form.setValue({
      reference: ' TEST ',
      description: ' application ',
      date: '2025-03-12',
    });
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(search).toHaveBeenLastCalledWith({
      reference: 'TEST',
      description: 'application',
      date: '2025-03-12',
      pageNumber: 0,
      pageSize: 10,
      sort: ['reference,asc'],
    });
    expect(fixture.nativeElement.textContent).toContain('Test fee');
  });

  it('uses submitted filters when paging and sorting, resetting the page on sort', () => {
    component.form.patchValue({ reference: 'TEST', date: '2025-03-12' });
    component.search();
    component.form.patchValue({ reference: 'unsubmitted', date: '2024-01-01' });
    component.onPageChange(1);
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        reference: 'TEST',
        date: '2025-03-12',
        pageNumber: 1,
      }),
    );
    component.onSortChange({ key: 'description', direction: 'desc' });
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        reference: 'TEST',
        date: '2025-03-12',
        pageNumber: 0,
        sort: ['description,desc'],
      }),
    );
  });

  it('validates the description limit without truncating user input', () => {
    const input = fixture.nativeElement.querySelector(
      'input#description',
    ) as HTMLInputElement;
    input.value = 'a'.repeat(251);
    input.dispatchEvent(new Event('input'));
    component.search();
    fixture.detectChanges();
    expect(input.value).toHaveLength(251);
    expect(search).not.toHaveBeenCalled();
    expect(component.errors()).toContainEqual(
      expect.objectContaining({
        text: 'Description must be 250 characters or fewer',
        href: '#description',
      }),
    );
    component.form.controls.description.setValue('a'.repeat(250));
    component.search();
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('rejects an overlong reference', () => {
    component.form.controls.reference.setValue('1234567890123');
    component.search();
    expect(search).not.toHaveBeenCalled();
    expect(component.errors()[0].text).toBe(
      'Reference must be 12 characters or fewer',
    );
  });

  it('cancels pending results on clear and restores initial filters', () => {
    const pending = new Subject<FeePage>();
    search.mockReturnValue(pending);
    const today = component.form.controls.date.value;
    component.form.controls.date.setValue('2025-03-12');
    component.search();
    expect(component.loading()).toBe(true);
    component.clear();
    expect(component.form.controls.date.value).toBe(today);
    pending.next(page);
    expect(component.rows()).toEqual([]);
    expect(component.loading()).toBe(false);
    expect(component.hasSearched()).toBe(false);
    expect(component.form.controls.reference.value).toBe('');
    expect(pending.observed).toBe(false);
  });

  it('cancels older searches and unsubscribes when leaving the page', () => {
    const first = new Subject<FeePage>();
    const second = new Subject<FeePage>();
    search.mockReturnValueOnce(first).mockReturnValueOnce(second);
    component.search();
    component.search();
    expect(first.observed).toBe(false);
    first.next(page);
    expect(component.rows()).toEqual([]);
    fixture.destroy();
    expect(second.observed).toBe(false);
  });

  it('shows empty results separately from API failure and allows retry', () => {
    search.mockReturnValueOnce(
      of({ ...page, content: [], totalElements: 0, totalPages: 0 }),
    );
    component.search();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No fees found');
    search.mockReturnValueOnce(throwError(() => new Error('Unavailable')));
    component.search();
    fixture.detectChanges();
    expect(component.errors()).toHaveLength(1);
    expect(fixture.nativeElement.textContent).not.toContain('No fees found');
    component.search();
    expect(component.errors()).toEqual([]);
    expect(component.rows()).toHaveLength(1);
  });

  async function returnToTab(): Promise<void> {
    fixture.destroy();
    fixture = TestBed.createComponent(FeesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('defaults an incomplete date to today when returning to the tab', async () => {
    component.form.controls.date.setValue('2025-03-12');
    component.search();
    const date = fixture.debugElement.query(By.directive(DateInputComponent))
      .componentInstance as DateInputComponent;
    date.dateForm.setValue({ day: '12', month: '', year: '2025' });
    component.search();

    expect(component.form.controls.date.value).toBeNull();
    expect(component.errors()).toContainEqual(
      expect.objectContaining({ id: 'date', text: 'Enter month' }),
    );

    await returnToTab();

    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/London',
    }).format(new Date());
    expect(component.form.controls.date.value).toBe(today);
    expect(component.errors()).toEqual([]);
    expect(component.fieldErrors.errorFor('date')).toBeUndefined();
    expect(search).toHaveBeenCalledTimes(1);
    component.onPageChange(1);
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({ date: '2025-03-12', pageNumber: 1 }),
    );
  });

  it('restores results, filters, page and sort when returning to the tab without refetching', async () => {
    component.form.setValue({
      reference: 'TEST',
      description: 'application',
      date: '2025-03-12',
    });
    component.search();
    component.onSortChange({ key: 'description', direction: 'desc' });
    component.onPageChange(1);
    component.form.controls.description.setValue('Draft description');
    component.form.controls.date.setValue('2024-01-01');
    const calls = search.mock.calls.length;
    await returnToTab();
    expect(search).toHaveBeenCalledTimes(calls);
    expect(component.rows()).toEqual([
      expect.objectContaining({
        reference: 'TEST',
        description: 'Test fee',
        amount: '£12.34',
        endDate: 'No end date',
      }),
    ]);
    expect(component.currentPage()).toBe(1);
    expect(component.sort()).toEqual({ key: 'description', direction: 'desc' });
    expect(component.form.getRawValue()).toEqual({
      reference: 'TEST',
      description: 'Draft description',
      date: '2024-01-01',
    });
    component.onPageChange(0);
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        description: 'application',
        date: '2025-03-12',
      }),
    );
  });

  it('does not restore cleared results on a later tab visit', async () => {
    component.search();
    await returnToTab();
    component.clear();
    await returnToTab();
    expect(component.rows()).toEqual([]);
    expect(component.hasSearched()).toBe(false);
    expect(component.form.controls.reference.value).toBe('');
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('restarts an interrupted request on returning without remaining stuck loading', async () => {
    const pending = new Subject<FeePage>();
    search.mockReturnValueOnce(pending);
    component.search();
    await returnToTab();
    expect(pending.observed).toBe(false);
    expect(search).toHaveBeenCalledTimes(2);
    expect(component.loading()).toBe(false);
    expect(component.rows()).toHaveLength(1);
  });

  it('uses the full description container width and omits the searching message', () => {
    const pending = new Subject<FeePage>();
    search.mockReturnValue(pending);
    component.search();
    fixture.detectChanges();
    const description = fixture.nativeElement.querySelector(
      'input#description',
    ) as HTMLInputElement;
    expect(description.classList.contains('govuk-input--width-10')).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain('Searching fees');
  });

  it('provides collapsed help explaining the available search controls', () => {
    const details = fixture.nativeElement.querySelector(
      'details',
    ) as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toContain(
      'Help with fees',
    );
    expect(details.textContent).toContain(
      'Leave Reference and Description blank',
    );
    expect(details.textContent).toContain('Fees cannot be created or amended');
  });

  it('has no accessibility violations in the search and results form', async () => {
    component.search();
    fixture.detectChanges();
    expect((await axe(fixture.nativeElement)).violations).toEqual([]);
  });

  it.each([0, null, 1234])(
    'renders amount %s without conflating missing and zero',
    (amount) => {
      search.mockReturnValue(
        of({ ...page, content: [{ ...page.content[0], amount }] }),
      );
      component.search();
      fixture.detectChanges();
      expect(component.rows()[0].amount).toBe(
        amount === null ? 'Not available' : amount === 0 ? '£0.00' : '£12.34',
      );
    },
  );

  it.each(['reference', 'description', 'amount', 'startDate', 'endDate'])(
    'requests server sorting by %s',
    (key) => {
      component.search();
      component.onSortChange({ key, direction: 'desc' });
      expect(search).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: [`${key},desc`], pageNumber: 0 }),
      );
      component.clear();
      expect(component.sort()).toEqual({ key: 'reference', direction: 'asc' });
      expect(component.currentPage()).toBe(0);
    },
  );

  it('has accessible linked validation errors', async () => {
    component.form.controls.reference.setValue('x'.repeat(13));
    component.search();
    fixture.detectChanges();
    expect((await axe(fixture.nativeElement)).violations).toEqual([]);
  });
});
