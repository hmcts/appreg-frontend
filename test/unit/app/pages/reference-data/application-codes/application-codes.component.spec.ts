import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { axe } from 'jest-axe';
import { Subject, of, throwError } from 'rxjs';

import { DateInputComponent } from '@components/date-input/date-input.component';
import { ApplicationCodesComponent } from '@components/reference-data/application-codes/application-codes.component';
import { ApplicationCodePage, ApplicationCodesApi } from '@openapi';

const page: ApplicationCodePage = {
  pageNumber: 0,
  pageSize: 10,
  totalElements: 12,
  totalPages: 2,
  elementsOnPage: 1,
  content: [
    {
      applicationCode: 'TEST',
      applicationCodeId: 17,
      title: 'Test application',
      wording: { template: '' },
      isFeeDue: false,
      requiresRespondent: false,
      bulkRespondentAllowed: false,
    },
  ],
};

describe('Reference application codes', () => {
  let fixture: ComponentFixture<ApplicationCodesComponent>;
  let component: ApplicationCodesComponent;
  const search = jest.fn();

  beforeEach(async () => {
    search.mockReset().mockReturnValue(of(page));
    await TestBed.configureTestingModule({
      imports: [ApplicationCodesComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApplicationCodesApi,
          useValue: { getApplicationCodes: search },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ApplicationCodesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('defaults to today in UK time without requesting data before searching', () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/London',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    expect(component.form.controls.date.value).toBe(today);
    expect(search).not.toHaveBeenCalled();
  });

  it('submits trimmed filters and the chosen date through the form', () => {
    component.form.setValue({
      code: ' TEST ',
      title: ' application ',
      date: '2025-03-12',
    });
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(search).toHaveBeenLastCalledWith({
      code: 'TEST',
      title: 'application',
      date: '2025-03-12',
      pageNumber: 0,
      pageSize: 10,
      sort: ['code,asc'],
    });
    expect(fixture.nativeElement.textContent).toContain('Test application');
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
    component.onSortChange({ key: 'title', direction: 'desc' });
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        code: 'TEST',
        date: '2025-03-12',
        pageNumber: 0,
        sort: ['title,desc'],
      }),
    );
  });

  it.each([
    ['', '', '', 'Enter day, month and year'],
    ['31', '2', '2025', 'Enter a valid date'],
    ['1', '', '2025', 'Enter month'],
  ])(
    'rejects date parts %s/%s/%s with linked errors',
    (day, month, year, message) => {
      const date = fixture.debugElement.query(By.directive(DateInputComponent))
        .componentInstance as DateInputComponent;
      date.dateForm.setValue({ day, month, year });
      component.search();
      fixture.detectChanges();
      expect(search).not.toHaveBeenCalled();
      expect(component.errors()).toContainEqual(
        expect.objectContaining({ text: message, href: '#active-on-day' }),
      );
      expect(
        fixture.nativeElement.querySelector('#active-on-day'),
      ).not.toBeNull();
    },
  );

  it('validates the title limit without truncating user input', () => {
    const input = fixture.nativeElement.querySelector(
      'input#title',
    ) as HTMLInputElement;
    input.value = 'a'.repeat(501);
    input.dispatchEvent(new Event('input'));
    component.search();
    fixture.detectChanges();
    expect(input.value).toHaveLength(501);
    expect(search).not.toHaveBeenCalled();
    expect(component.errors()).toContainEqual(
      expect.objectContaining({
        text: 'Title must be 500 characters or fewer',
        href: '#title',
      }),
    );
    component.form.controls.title.setValue('a'.repeat(500));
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
    const pending = new Subject<ApplicationCodePage>();
    search.mockReturnValue(pending);
    component.search();
    expect(component.loading()).toBe(true);
    component.clear();
    pending.next(page);
    expect(component.rows()).toEqual([]);
    expect(component.loading()).toBe(false);
    expect(component.hasSearched()).toBe(false);
    expect(component.form.controls.code.value).toBe('');
    expect(component.form.controls.date.value).toBeTruthy();
    expect(pending.observed).toBe(false);
  });

  it('cancels older searches and unsubscribes when leaving the page', () => {
    const first = new Subject<ApplicationCodePage>();
    const second = new Subject<ApplicationCodePage>();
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
      'No application codes found',
    );
    search.mockReturnValueOnce(throwError(() => new Error('Unavailable')));
    component.search();
    fixture.detectChanges();
    expect(component.errors()).toHaveLength(1);
    expect(fixture.nativeElement.textContent).not.toContain(
      'No application codes found',
    );
    component.search();
    expect(component.errors()).toEqual([]);
    expect(component.rows()).toHaveLength(1);
  });

  async function returnToTab(): Promise<void> {
    fixture.destroy();
    fixture = TestBed.createComponent(ApplicationCodesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it.each([
    ['blank', { day: '', month: '', year: '' }],
    ['incomplete', { day: '12', month: '', year: '2025' }],
  ])(
    'defaults to today when returning to the tab with %s date input',
    async (_, parts) => {
      component.form.controls.date.setValue('2025-03-12');
      component.search();
      const date = fixture.debugElement.query(By.directive(DateInputComponent))
        .componentInstance as DateInputComponent;
      date.dateForm.setValue(parts);
      component.search();
      expect(component.form.controls.date.value).toBeNull();
      expect(component.fieldErrors.errorFor('date')).toBeDefined();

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
    },
  );

  it('restores results, filters, page and sort when returning to the tab without refetching', async () => {
    component.form.setValue({
      code: 'TEST',
      title: 'application',
      date: '2025-03-12',
    });
    component.search();
    component.onSortChange({ key: 'title', direction: 'desc' });
    component.onPageChange(1);
    component.form.controls.title.setValue('Draft title');
    const calls = search.mock.calls.length;
    await returnToTab();
    expect(search).toHaveBeenCalledTimes(calls);
    expect(component.rows()).toEqual([
      {
        code: 'TEST',
        title: 'Test application',
        applicationCodeId: 17,
        isFeeDue: 'No',
        date: '2025-03-12',
      },
    ]);
    expect(component.currentPage()).toBe(1);
    expect(component.sort()).toEqual({ key: 'title', direction: 'desc' });
    expect(component.form.getRawValue()).toEqual({
      code: 'TEST',
      title: 'Draft title',
      date: '2025-03-12',
    });
    component.onPageChange(0);
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'application', date: '2025-03-12' }),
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
    const pending = new Subject<ApplicationCodePage>();
    search.mockReturnValueOnce(pending);
    component.search();
    await returnToTab();
    expect(pending.observed).toBe(false);
    expect(search).toHaveBeenCalledTimes(2);
    expect(component.loading()).toBe(false);
    expect(component.rows()).toHaveLength(1);
  });

  it('uses the full title container width and omits the searching message', () => {
    const pending = new Subject<ApplicationCodePage>();
    search.mockReturnValue(pending);
    component.search();
    fixture.detectChanges();
    const title = fixture.nativeElement.querySelector(
      'input#title',
    ) as HTMLInputElement;
    expect(title.classList.contains('govuk-input--width-10')).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain(
      'Searching application codes',
    );
  });

  it('provides collapsed help explaining the available search controls', () => {
    const details = fixture.nativeElement.querySelector(
      'details',
    ) as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toContain(
      'Help with application codes',
    );
    expect(details.textContent).toContain('Active on defaults to today');
    expect(details.textContent).toContain('Leave Code and Title blank');
    expect(details.textContent).toContain(
      'Application codes cannot be created or amended',
    );
  });

  it('links View to the exact record and submitted date, even when the date input changes', () => {
    component.form.controls.date.setValue('2025-03-12');
    component.search();
    component.form.controls.date.setValue('2024-01-01');
    fixture.detectChanges();
    const navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    const button = fixture.nativeElement.querySelector(
      'app-sortable-table button.govuk-button',
    ) as HTMLButtonElement;
    expect(button.textContent).toContain('View');
    expect(button.textContent).toContain('TEST');
    button.click();
    expect(navigate).toHaveBeenCalledWith(
      ['/reference-data/application-codes', 17],
      { queryParams: { date: '2025-03-12' } },
    );
  });

  it.each([true, false])(
    'shows fee status %s and supports fee sorting',
    (isFeeDue) => {
      search.mockReturnValue(
        of({ ...page, content: [{ ...page.content[0], isFeeDue }] }),
      );
      component.search();
      fixture.detectChanges();
      expect(component.rows()[0].isFeeDue).toBe(isFeeDue ? 'Yes' : 'No');
      expect(
        fixture.nativeElement.querySelector('app-sortable-table').textContent,
      ).toContain(isFeeDue ? 'Yes' : 'No');
      component.onSortChange({ key: 'isFeeDue', direction: 'desc' });
      expect(search).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: ['feeDue,desc'] }),
      );
    },
  );

  it('has no accessibility violations in the search and results form', async () => {
    component.search();
    fixture.detectChanges();
    expect((await axe(fixture.nativeElement)).violations).toEqual([]);
  });
});
