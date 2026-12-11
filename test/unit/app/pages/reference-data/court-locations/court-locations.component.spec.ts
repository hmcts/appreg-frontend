import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { axe } from 'jest-axe';
import { Subject, of, throwError } from 'rxjs';

import { DateInputComponent } from '@components/date-input/date-input.component';
import { CourtLocationsComponent } from '@components/reference-data/court-locations/court-locations.component';
import { CourtLocationPage, CourtLocationsApi } from '@openapi';

const page: CourtLocationPage = {
  pageNumber: 0,
  pageSize: 10,
  totalElements: 12,
  totalPages: 2,
  elementsOnPage: 1,
  content: [
    {
      locationCode: 'TEST',
      name: 'Test court',
      courtId: 1,
    },
  ],
};

describe('Reference court locations', () => {
  let fixture: ComponentFixture<CourtLocationsComponent>;
  let component: CourtLocationsComponent;
  const search = jest.fn();

  beforeEach(async () => {
    search.mockReset().mockReturnValue(of(page));
    await TestBed.configureTestingModule({
      imports: [CourtLocationsComponent],
      providers: [
        {
          provide: CourtLocationsApi,
          useValue: { getCourtLocations: search },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CourtLocationsComponent);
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
      sort: ['code,asc'],
    });
  });

  it.each([
    ['', '', '', 'Enter day, month and year'],
    ['1', '', '2025', 'Enter month'],
    ['31', '2', '2025', 'Enter a valid date'],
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
      code: ' TEST ',
      name: ' application ',
      date: '2025-03-12',
    });
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(search).toHaveBeenLastCalledWith({
      code: 'TEST',
      name: 'application',
      date: '2025-03-12',
      pageNumber: 0,
      pageSize: 10,
      sort: ['code,asc'],
    });
    expect(fixture.nativeElement.textContent).toContain('Test court');
  });

  it('uses submitted filters when paging and sorting, resetting the page on sort', () => {
    component.form.patchValue({ code: 'TEST', date: '2025-03-12' });
    component.search();
    component.form.patchValue({ code: 'unsubmitted', date: '2024-01-01' });
    component.onPageChange(1);
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        code: 'TEST',
        date: '2025-03-12',
        pageNumber: 1,
      }),
    );
    component.onSortChange({ key: 'name', direction: 'desc' });
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        code: 'TEST',
        date: '2025-03-12',
        pageNumber: 0,
        sort: ['name,desc'],
      }),
    );
  });

  it('validates the name limit without truncating user input', () => {
    const input = fixture.nativeElement.querySelector(
      'input#name',
    ) as HTMLInputElement;
    input.value = 'a'.repeat(101);
    input.dispatchEvent(new Event('input'));
    component.search();
    fixture.detectChanges();
    expect(input.value).toHaveLength(101);
    expect(search).not.toHaveBeenCalled();
    expect(component.errors()).toContainEqual(
      expect.objectContaining({
        text: 'Name must be 100 characters or fewer',
        href: '#name',
      }),
    );
    component.form.controls.name.setValue('a'.repeat(100));
    component.search();
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('rejects an overlong code', () => {
    component.form.controls.code.setValue('12345678901');
    component.search();
    expect(search).not.toHaveBeenCalled();
    expect(component.errors()[0].text).toBe(
      'Code must be 10 characters or fewer',
    );
  });

  it('cancels pending results on clear and restores initial filters', () => {
    const pending = new Subject<CourtLocationPage>();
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
    expect(component.form.controls.code.value).toBe('');
    expect(pending.observed).toBe(false);
  });

  it('cancels older searches and unsubscribes when leaving the page', () => {
    const first = new Subject<CourtLocationPage>();
    const second = new Subject<CourtLocationPage>();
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
    expect(fixture.nativeElement.textContent).toContain(
      'No court locations found',
    );
    search.mockReturnValueOnce(throwError(() => new Error('Unavailable')));
    component.search();
    fixture.detectChanges();
    expect(component.errors()).toHaveLength(1);
    expect(fixture.nativeElement.textContent).not.toContain(
      'No court locations found',
    );
    component.search();
    expect(component.errors()).toEqual([]);
    expect(component.rows()).toHaveLength(1);
  });

  async function returnToTab(): Promise<void> {
    fixture.destroy();
    fixture = TestBed.createComponent(CourtLocationsComponent);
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
      code: 'TEST',
      name: 'application',
      date: '2025-03-12',
    });
    component.search();
    component.onSortChange({ key: 'name', direction: 'desc' });
    component.onPageChange(1);
    component.form.controls.name.setValue('Draft name');
    component.form.controls.date.setValue('2024-01-01');
    const calls = search.mock.calls.length;
    await returnToTab();
    expect(search).toHaveBeenCalledTimes(calls);
    expect(component.rows()).toEqual([{ code: 'TEST', name: 'Test court' }]);
    expect(component.currentPage()).toBe(1);
    expect(component.sort()).toEqual({ key: 'name', direction: 'desc' });
    expect(component.form.getRawValue()).toEqual({
      code: 'TEST',
      name: 'Draft name',
      date: '2024-01-01',
    });
    component.onPageChange(0);
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'application', date: '2025-03-12' }),
    );
  });

  it('does not restore cleared results on a later tab visit', async () => {
    component.search();
    await returnToTab();
    component.clear();
    await returnToTab();
    expect(component.rows()).toEqual([]);
    expect(component.hasSearched()).toBe(false);
    expect(component.form.controls.code.value).toBe('');
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('restarts an interrupted request on returning without remaining stuck loading', async () => {
    const pending = new Subject<CourtLocationPage>();
    search.mockReturnValueOnce(pending);
    component.search();
    await returnToTab();
    expect(pending.observed).toBe(false);
    expect(search).toHaveBeenCalledTimes(2);
    expect(component.loading()).toBe(false);
    expect(component.rows()).toHaveLength(1);
  });

  it('uses the full name container width and omits the searching message', () => {
    const pending = new Subject<CourtLocationPage>();
    search.mockReturnValue(pending);
    component.search();
    fixture.detectChanges();
    const name = fixture.nativeElement.querySelector(
      'input#name',
    ) as HTMLInputElement;
    expect(name.classList.contains('govuk-input--width-10')).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain(
      'Searching court locations',
    );
  });

  it('provides collapsed help explaining the available search controls', () => {
    const details = fixture.nativeElement.querySelector(
      'details',
    ) as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toContain(
      'Help with court locations',
    );
    expect(details.textContent).toContain('Leave Code and Name blank');
    expect(details.textContent).toContain(
      'Court locations cannot be created or amended',
    );
  });

  it('has no accessibility violations in the search and results form', async () => {
    component.search();
    fixture.detectChanges();
    expect((await axe(fixture.nativeElement)).violations).toEqual([]);
  });
});
