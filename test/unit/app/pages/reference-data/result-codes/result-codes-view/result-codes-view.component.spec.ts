import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';

import { ResultCodesViewComponent } from '@components/reference-data/result-codes/result-codes-view/result-codes-view.component';
import { ResultCodesComponent } from '@components/reference-data/result-codes/result-codes.component';
import {
  ResultCodeGetDetailDto,
  ResultCodePage,
  ResultCodesApi,
} from '@openapi';

const resultCodesPath = 'reference-data/result-codes';
const detail: ResultCodeGetDetailDto = {
  id: 17,
  resultCode: 'TEST',
  title: 'Test result',
  wording: {
    template: String.raw`Adjourned until {{ Date }} at \{\{ Location \}\}.`,
  },
  startDate: '2025-01-01',
  endDate: '2025-03-31',
};
const page: ResultCodePage = {
  pageNumber: 0,
  pageSize: 10,
  totalElements: 1,
  totalPages: 1,
  elementsOnPage: 1,
  content: [
    { id: detail.id, resultCode: detail.resultCode, title: detail.title },
  ],
};

describe('Result code details', () => {
  const getById = jest.fn();
  const search = jest.fn();

  beforeEach(() => {
    getById.mockReset().mockReturnValue(of(detail));
    search.mockReset().mockReturnValue(of(page));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: `${resultCodesPath}/:id`,
            component: ResultCodesViewComponent,
          },
          { path: resultCodesPath, component: ResultCodesComponent },
          {
            path: 'result-code-without-id',
            component: ResultCodesViewComponent,
          },
        ]),
        {
          provide: ResultCodesApi,
          useValue: { getResultCodeById: getById, getResultCodes: search },
        },
      ],
    });
  });

  it('loads the result code by ID and displays its wording and dates', async () => {
    const harness = await RouterTestingHarness.create(`/${resultCodesPath}/17`);
    const values = Array.from(
      harness.routeNativeElement!.querySelectorAll(
        '.govuk-summary-list__value',
      ),
      (value) => value.textContent?.trim(),
    );

    expect(getById).toHaveBeenCalledTimes(1);
    expect(getById).toHaveBeenCalledWith({ id: 17 });
    expect(values).toEqual([
      'TEST',
      'Test result',
      'Adjourned until {{ Date }} at {{ Location }}.',
      '1 Jan 2025',
      '31 Mar 2025',
    ]);
    expect(
      harness.routeNativeElement?.querySelector('app-error-summary'),
    ).toBeNull();
  });

  it('displays plain wording and a dash for an open-ended result code', async () => {
    getById.mockReturnValueOnce(
      of({ ...detail, wording: { template: 'Case closed.' }, endDate: null }),
    );
    const harness = await RouterTestingHarness.create(`/${resultCodesPath}/17`);

    const values = harness.routeNativeElement!.querySelectorAll(
      '.govuk-summary-list__value',
    );
    expect(values[2]?.textContent?.trim()).toBe('Case closed.');
    expect(values[4]?.textContent?.trim()).toBe('—');
  });

  it('shows an inline error without fetching when the ID is absent', async () => {
    const harness = await RouterTestingHarness.create(
      '/result-code-without-id',
    );

    expect(getById).not.toHaveBeenCalled();
    expect(
      harness.routeNativeElement?.querySelector('app-error-summary')
        ?.textContent,
    ).toContain(
      'The result code link is invalid. Return to Result codes and search again.',
    );
  });

  it('shows the API problem detail in the inline error summary', async () => {
    getById.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { detail: 'The result code could not be found.' },
          }),
      ),
    );
    const harness = await RouterTestingHarness.create(`/${resultCodesPath}/17`);

    expect(
      harness.routeNativeElement?.querySelector('app-error-summary')
        ?.textContent,
    ).toContain('The result code could not be found.');
  });

  it('opens the selected result from View and restores the search on return', async () => {
    const harness = await RouterTestingHarness.create();
    const list = await harness.navigateByUrl(
      `/${resultCodesPath}`,
      ResultCodesComponent,
    );
    list.form.controls.code.setValue('TEST');
    list.search();
    harness.detectChanges();

    const detailUrl = `/${resultCodesPath}/17`;
    const viewLink =
      harness.routeNativeElement?.querySelector<HTMLAnchorElement>(
        'app-sortable-table a.govuk-button',
      );
    expect(viewLink?.getAttribute('href')).toBe(detailUrl);
    viewLink?.click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe(detailUrl);
    expect(getById).toHaveBeenCalledWith({ id: 17 });

    harness
      .routeNativeElement!.querySelector<HTMLAnchorElement>(
        `app-breadcrumbs a[href="/${resultCodesPath}"]`,
      )!
      .click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe(`/${resultCodesPath}`);
    expect(search).toHaveBeenCalledTimes(1);
    expect(
      harness.routeNativeElement?.querySelector<HTMLInputElement>('input#code')
        ?.value,
    ).toBe('TEST');
    expect(
      harness.routeNativeElement?.querySelector('tbody')?.textContent,
    ).toContain('Test result');
  });
});
