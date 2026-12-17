import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { axe } from 'jest-axe';
import { Subject, of, throwError } from 'rxjs';

import { ApplicationCodeViewComponent } from '@components/reference-data/application-codes/application-code-view.component';
import { ApplicationCodesComponent } from '@components/reference-data/application-codes/application-codes.component';
import { ApplicationCodeGetDetailDto, ApplicationCodesApi } from '@openapi';

const detail: ApplicationCodeGetDetailDto = {
  applicationCodeId: 17,
  applicationCode: 'TEST',
  title: 'Test code',
  wording: { template: 'Wording with {placeholder}' },
  isFeeDue: true,
  requiresRespondent: true,
  bulkRespondentAllowed: false,
  startDate: '2025-01-01',
  endDate: null,
  feeReference: 'F1',
  feeDescription: 'Standard test fee',
  feeAmount: { value: 12345 },
  offsiteFeeReference: 'F2',
  offsiteFeeDescription: 'Offsite test fee',
  offsiteFeeAmount: { value: 0 },
};

describe('Application code details', () => {
  const getById = jest.fn();
  const search = jest.fn();
  beforeEach(() => {
    getById.mockReset().mockReturnValue(of(detail));
    search.mockReset().mockReturnValue(
      of({
        pageNumber: 0,
        pageSize: 10,
        totalElements: 1,
        totalPages: 1,
        elementsOnPage: 1,
        content: [detail],
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'reference-data/application-codes/:id',
            component: ApplicationCodeViewComponent,
          },
          {
            path: 'reference-data/application-codes',
            component: ApplicationCodesComponent,
          },
        ]),
        {
          provide: ApplicationCodesApi,
          useValue: {
            getApplicationCodeById: getById,
            getApplicationCodes: search,
          },
        },
      ],
    });
  });

  it('loads the exact record with the fee date and displays pence as pounds', async () => {
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes/17?date=2025-03-12',
    );
    expect(getById).toHaveBeenCalledWith(
      { id: 17, date: '2025-03-12' },
      'body',
      false,
      { transferCache: false },
    );
    const text = harness.routeNativeElement?.textContent;
    expect(text).toContain('Wording with {placeholder}');
    expect(text).toContain('£123.45');
    expect(text).toContain('£0.00');
    expect(text).toContain('Standard test fee');
    expect(text).toContain('Offsite test fee');
    expect(text).toContain('Respondent required');
    expect(text).toContain('Multiple respondents allowed');
    expect((await axe(harness.routeNativeElement!)).violations).toEqual([]);
  });

  it('hides fee lists when isFeeDue is false even if fee metadata is populated', async () => {
    getById.mockReturnValue(of({ ...detail, isFeeDue: false }));
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes/17',
    );
    expect(harness.routeNativeElement?.textContent).toContain(
      'There is no associated fee',
    );
    expect(harness.routeNativeElement?.querySelectorAll('h3')).toHaveLength(0);
    expect(harness.routeNativeElement?.querySelectorAll('dl')).toHaveLength(1);
  });

  it('keeps fee lists for a zero amount even when fee references are absent', async () => {
    getById.mockReturnValue(
      of({
        ...detail,
        feeReference: null,
        feeDescription: null,
        feeAmount: { value: 0 },
        offsiteFeeReference: null,
        offsiteFeeDescription: null,
        offsiteFeeAmount: null,
      }),
    );
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes/17',
    );
    expect(harness.routeNativeElement?.textContent).toContain('£0.00');
    expect(harness.routeNativeElement?.textContent).not.toContain(
      'There is no associated fee',
    );
    expect(harness.routeNativeElement?.querySelectorAll('h3')).toHaveLength(2);
  });

  it('distinguishes missing fee amounts from zero', async () => {
    getById.mockReturnValue(of({ ...detail, feeAmount: null }));
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes/17',
    );
    expect(harness.routeNativeElement?.textContent).toContain('Not available');
    expect(harness.routeNativeElement?.textContent).toContain('£0.00');
  });

  it.each([
    'invalid?date=2025-01-01',
    '17?date=2025-02-30',
    '17?date=invalid',
    '0',
  ])('rejects malformed detail links: %s', async (suffix) => {
    const harness = await RouterTestingHarness.create(
      `/reference-data/application-codes/${suffix}`,
    );
    expect(getById).not.toHaveBeenCalled();
    expect(harness.routeNativeElement?.textContent).toContain(
      'The application code link is invalid',
    );
  });

  it('shows a load error with retry and a working return link', async () => {
    getById.mockReturnValueOnce(throwError(() => ({ status: 404 })));
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes/17?date=2025-03-12',
    );
    expect(
      harness.routeNativeElement?.querySelector('app-error-summary'),
    ).not.toBeNull();
    (
      harness.routeNativeElement?.querySelector('button') as HTMLButtonElement
    ).click();
    harness.detectChanges();
    expect(getById).toHaveBeenCalledTimes(2);
    expect(harness.routeNativeElement?.textContent).toContain('Test code');
    (
      harness.routeNativeElement?.querySelector(
        'a[href="/reference-data/application-codes"]',
      ) as HTMLAnchorElement
    ).click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe(
      '/reference-data/application-codes',
    );
  });

  it('cancels old detail requests when navigating to another record', async () => {
    const pending = new Subject<ApplicationCodeGetDetailDto>();
    getById.mockReturnValueOnce(pending);
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes/17',
    );
    await harness.navigateByUrl(
      '/reference-data/application-codes/18?date=2025-03-12',
    );
    expect(pending.observed).toBe(false);
    expect(getById).toHaveBeenLastCalledWith(
      { id: 18, date: '2025-03-12' },
      'body',
      false,
      { transferCache: false },
    );
  });

  it('returns from View to the same search results without refetching', async () => {
    const harness = await RouterTestingHarness.create();
    const list = await harness.navigateByUrl(
      '/reference-data/application-codes',
      ApplicationCodesComponent,
    );
    list.form.setValue({ code: 'TEST', title: 'Test', date: '2025-03-12' });
    list.search();
    list.onSortChange({ key: 'title', direction: 'desc' });
    harness.detectChanges();
    const calls = search.mock.calls.length;
    const detailUrl = '/reference-data/application-codes/17?date=2025-03-12';
    const viewLink =
      harness.routeNativeElement?.querySelector<HTMLAnchorElement>(
        'app-sortable-table a.govuk-button',
      );
    expect(viewLink?.getAttribute('href')).toBe(detailUrl);
    viewLink?.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe(detailUrl);
    (
      harness.routeNativeElement?.querySelector(
        'a[href="/reference-data/application-codes"]',
      ) as HTMLAnchorElement
    ).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(search).toHaveBeenCalledTimes(calls);
    const restored = harness.routeDebugElement
      ?.componentInstance as ApplicationCodesComponent;
    expect(restored.form.getRawValue()).toEqual({
      code: 'TEST',
      title: 'Test',
      date: '2025-03-12',
    });
    expect(restored.sort()).toEqual({ key: 'title', direction: 'desc' });
    expect(restored.rows()[0].applicationCodeId).toBe(17);
  });

  it('does not fetch detail during SSR', async () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    await RouterTestingHarness.create('/reference-data/application-codes/17');
    expect(getById).not.toHaveBeenCalled();
  });
});
