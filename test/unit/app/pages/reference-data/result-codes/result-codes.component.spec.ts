import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { axe } from 'jest-axe';
import { Subject, of, throwError } from 'rxjs';

import { DateInputComponent } from '@components/date-input/date-input.component';
import { ResultCodesComponent } from '@components/reference-data/result-codes/result-codes.component';
import { ResultCodePage, ResultCodesApi } from '@openapi';

const page: ResultCodePage = {
  pageNumber: 0,
  pageSize: 10,
  totalElements: 12,
  totalPages: 2,
  elementsOnPage: 1,
  content: [
    {
      resultCode: 'TEST',
      title: 'Test result',
      id: 1,
    },
  ],
};

describe('Reference result codes', () => {
  let fixture: ComponentFixture<ResultCodesComponent>;
  let component: ResultCodesComponent;
  const search = jest.fn();

  beforeEach(async () => {
    search.mockReset().mockReturnValue(of(page));
    await TestBed.configureTestingModule({
      imports: [ResultCodesComponent],
      providers: [
        {
          provide: ResultCodesApi,
          useValue: { getResultCodes: search },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ResultCodesComponent);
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
    expect(fixture.nativeElement.textContent).toContain('Test result');
  });

  it('navigates to the detail route when view is called with a result code ID', () => {
    const navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    component.view({ code: 'TEST', title: 'Test result', resultCodeId: 17 });

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/reference-data/result-codes', 17]);
  });

  it('shows Details unavailable and prevents navigation when a result has no ID', () => {
    const navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    search.mockReturnValueOnce(
      of({ ...page, content: [{ ...page.content[0], id: undefined }] }),
    );

    component.search();
    fixture.detectChanges();

    const table = fixture.nativeElement.querySelector('app-sortable-table');
    expect(table.textContent).toContain('Details unavailable');
    expect(table.querySelector('button.govuk-button')).toBeNull();

    component.view({ code: 'TEST', title: 'Test result' });
    expect(navigate).not.toHaveBeenCalled();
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

  it('allows paging when the response omits the total page count', () => {
    search.mockReturnValue(of({ ...page, totalPages: undefined }));

    component.search();

    expect(component.totalPages()).toBe(2);
    component.onPageChange(1);
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNumber: 1 }),
    );
  });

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
    const pending = new Subject<ResultCodePage>();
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
    const first = new Subject<ResultCodePage>();
    const second = new Subject<ResultCodePage>();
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
      'No result codes found',
    );
    search.mockReturnValueOnce(throwError(() => new Error('Unavailable')));
    component.search();
    fixture.detectChanges();
    expect(component.errors()).toHaveLength(1);
    expect(fixture.nativeElement.textContent).not.toContain(
      'No result codes found',
    );
    component.search();
    expect(component.errors()).toEqual([]);
    expect(component.rows()).toHaveLength(1);
  });

  async function returnToTab(): Promise<void> {
    fixture.destroy();
    fixture = TestBed.createComponent(ResultCodesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('defaults a blank date to today and retains other errors when returning to the tab', async () => {
    component.form.controls.date.setValue(null);
    component.form.controls.code.setValue('A'.repeat(11));
    component.search();
    expect(component.errors().map(({ id }) => id)).toEqual(['code', 'date']);

    await returnToTab();

    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/London',
    }).format(new Date());
    expect(component.form.controls.date.value).toBe(today);
    expect(component.errors().map(({ id }) => id)).toEqual(['code']);
    expect(component.fieldErrors.items().map(({ id }) => id)).toEqual(['code']);
    expect(search).not.toHaveBeenCalled();
    component.form.controls.code.setValue('TEST');
    component.search();
    expect(search).toHaveBeenLastCalledWith(
      expect.objectContaining({ code: 'TEST', date: today }),
    );
  });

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
    component.form.controls.date.setValue('2024-01-01');
    const calls = search.mock.calls.length;
    await returnToTab();
    expect(search).toHaveBeenCalledTimes(calls);
    expect(component.rows()).toEqual([
      { code: 'TEST', title: 'Test result', resultCodeId: 1 },
    ]);
    expect(component.currentPage()).toBe(1);
    expect(component.sort()).toEqual({ key: 'title', direction: 'desc' });
    expect(component.form.getRawValue()).toEqual({
      code: 'TEST',
      title: 'Draft title',
      date: '2024-01-01',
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
    const pending = new Subject<ResultCodePage>();
    search.mockReturnValueOnce(pending);
    component.search();
    await returnToTab();
    expect(pending.observed).toBe(false);
    expect(search).toHaveBeenCalledTimes(2);
    expect(component.loading()).toBe(false);
    expect(component.rows()).toHaveLength(1);
  });

  it('uses the full title container width and omits the searching message', () => {
    const pending = new Subject<ResultCodePage>();
    search.mockReturnValue(pending);
    component.search();
    fixture.detectChanges();
    const title = fixture.nativeElement.querySelector(
      'input#title',
    ) as HTMLInputElement;
    expect(title.classList.contains('govuk-input--width-10')).toBe(false);
    expect(fixture.nativeElement.textContent).not.toContain(
      'Searching result codes',
    );
  });

  it('provides collapsed help explaining the available search controls', () => {
    const details = fixture.nativeElement.querySelector(
      'details',
    ) as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toContain(
      'Help with result codes',
    );
    expect(details.textContent).toContain('Leave Code and Title blank');
    expect(details.textContent).toContain(
      'Result codes cannot be created or amended',
    );
  });

  it('has no accessibility violations in the search and results form', async () => {
    component.search();
    fixture.detectChanges();
    expect((await axe(fixture.nativeElement)).violations).toEqual([]);
  });
});
