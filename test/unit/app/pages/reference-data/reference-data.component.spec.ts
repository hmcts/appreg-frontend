import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Route, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { axe } from 'jest-axe';

import { routes } from '../../../../../src/app/app.routes';

import { SessionService } from '@services/session.service';

@Component({ standalone: true, template: '<h1>Reference record</h1>' })
class ReferenceRecordStub {}

// Keep the real layout, redirects and guards; isolate API-backed leaf pages.
function stubLeafPages(route: Route): Route {
  if (route.children) {
    return { ...route, children: route.children.map(stubLeafPages) };
  }
  if (route.loadComponent) {
    return {
      ...route,
      loadComponent: undefined,
      component: ReferenceRecordStub,
    };
  }
  return route;
}

describe('Reference data navigation', () => {
  const refresh = jest.fn();

  beforeEach(() => {
    refresh.mockReset().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          ...routes
            .filter((route) =>
              [
                'reference-data',
                'standard-applicants',
                'standard-applicants/:id',
              ].includes(route.path ?? ''),
            )
            .map(stubLeafPages),
          { path: 'login', component: ReferenceRecordStub },
        ]),
        { provide: SessionService, useValue: { refresh } },
      ],
    });
  });

  it.each([
    ['/reference-data', '/reference-data/standard-applicants'],
    ['/standard-applicants', '/reference-data/standard-applicants'],
    ['/standard-applicants/TEST', '/reference-data/standard-applicants/TEST'],
    [
      '/standard-applicants/TEST?source=bookmark#details',
      '/reference-data/standard-applicants/TEST?source=bookmark#details',
    ],
  ])('resolves %s to %s', async (source, target) => {
    const harness = await RouterTestingHarness.create(source);
    expect(TestBed.inject(Router).url).toBe(target);
    expect(refresh).toHaveBeenCalled();
    expect(harness.routeNativeElement?.textContent).toContain(
      'Reference record',
    );
  });

  it.each([
    '/reference-data',
    '/reference-data/application-codes/17?date=2025-03-12',
    '/reference-data/result-codes',
    '/reference-data/court-locations',
    '/reference-data/fees',
    '/standard-applicants',
    '/standard-applicants/TEST',
  ])('requires a session when entering through %s', async (source) => {
    refresh.mockResolvedValue(false);
    await RouterTestingHarness.create(source);
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('marks the dataset page and its details correctly and supports returning through the link', async () => {
    const harness = await RouterTestingHarness.create('/reference-data');
    const link = () =>
      harness.routeNativeElement?.querySelector(
        'nav[aria-label="Reference data"] a',
      ) as HTMLAnchorElement;
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(link().getAttribute('aria-current')).toBe('page');
    await harness.navigateByUrl('/reference-data/standard-applicants/TEST');
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(link().getAttribute('aria-current')).toBe('true');
    link().click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe(
      '/reference-data/standard-applicants',
    );
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(link().getAttribute('aria-current')).toBe('page');
  });

  it('navigates between datasets and marks only the current link', async () => {
    const harness = await RouterTestingHarness.create('/reference-data');
    const link = harness.routeNativeElement?.querySelector(
      'a[href="/reference-data/application-codes"]',
    ) as HTMLAnchorElement;
    link.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe(
      '/reference-data/application-codes',
    );
    const current = harness.routeNativeElement?.querySelectorAll(
      'nav a[aria-current]',
    );
    expect(current).toHaveLength(1);
    expect(current?.[0].textContent?.trim()).toBe('Application codes');
  });

  it('opens Result codes and highlights only its navigation link', async () => {
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes',
    );
    const link = harness.routeNativeElement?.querySelector(
      'a[href="/reference-data/result-codes"]',
    ) as HTMLAnchorElement;
    link.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/reference-data/result-codes');
    const current = harness.routeNativeElement?.querySelectorAll(
      'nav a[aria-current]',
    );
    expect(current).toHaveLength(1);
    expect(current?.[0].textContent?.trim()).toBe('Result codes');
    expect(current?.[0].getAttribute('aria-current')).toBe('page');
  });

  it('opens Court locations and highlights only its navigation link', async () => {
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes',
    );
    const link = harness.routeNativeElement?.querySelector(
      'a[href="/reference-data/court-locations"]',
    ) as HTMLAnchorElement;
    link.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/reference-data/court-locations');
    const current = harness.routeNativeElement?.querySelectorAll(
      'nav a[aria-current]',
    );
    expect(current).toHaveLength(1);
    expect(current?.[0].textContent?.trim()).toBe('Court locations');
  });
  it('opens Fees and highlights only its navigation link', async () => {
    const harness = await RouterTestingHarness.create(
      '/reference-data/application-codes',
    );
    const link = harness.routeNativeElement?.querySelector(
      'a[href="/reference-data/fees"]',
    ) as HTMLAnchorElement;
    link.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/reference-data/fees');
    const current = harness.routeNativeElement?.querySelectorAll(
      'nav a[aria-current]',
    );
    expect(current).toHaveLength(1);
    expect(current?.[0].textContent?.trim()).toBe('Fees');
  });

  it.each([
    [
      'Application codes',
      '/reference-data/application-codes/17?date=2025-03-12',
    ],
    ['Result codes', '/reference-data/result-codes/17'],
  ])(
    'marks %s as the current section on its details page',
    async (label, path) => {
      const harness = await RouterTestingHarness.create(path);
      await harness.fixture.whenStable();
      harness.detectChanges();
      const current = harness.routeNativeElement?.querySelectorAll(
        'nav a[aria-current]',
      );
      expect(current).toHaveLength(1);
      expect(current?.[0].textContent?.trim()).toBe(label);
      expect(current?.[0].getAttribute('aria-current')).toBe('true');
    },
  );

  it('has no accessibility violations in the section layout', async () => {
    const harness = await RouterTestingHarness.create('/reference-data');
    const result = await axe(harness.routeNativeElement!);
    expect(result.violations).toEqual([]);
  });
});
