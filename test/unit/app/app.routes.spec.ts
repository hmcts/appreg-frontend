import { Observable, of } from 'rxjs';

import { routes } from '../../../src/app/app.routes';
import { applicationListGuard } from '../../../src/app/guards/application-list.guard';
import { canLeavePageGuard } from '../../../src/app/guards/can-leave-page.guard';
import { sessionGuard } from '../../../src/app/guards/session.guard';

describe('app.routes', () => {
  it('protects and lazy loads notifications', async () => {
    const route = routes.find((item) => item.path === 'notifications');
    expect(route?.canActivate).toEqual([sessionGuard]);
    expect(route?.title).toBe(
      'Notifications - HMCTS Applications register - GOV.UK',
    );
    expect(typeof (await route?.loadComponent?.())).toBe('function');
  });
  it('protects and lazy loads the report preview route', async () => {
    const preview = routes.find(
      (route) => route.path === 'reports/:jobId/preview',
    );

    expect(preview?.canActivate).toEqual([sessionGuard]);
    expect(preview?.data?.['preview']).toBe(true);
    expect(typeof (await preview?.loadComponent?.())).toBe('function');
  });

  it('protects the independent preview route and lazy loads its component', async () => {
    const parent = routes.find((route) => route.path === 'applications-list');
    const preview = parent?.children?.find(
      (route) => route.path === ':id/preview',
    );
    expect(parent?.canActivate).toContain(sessionGuard);
    expect(preview?.canActivate).toEqual([applicationListGuard]);
    expect(preview?.data?.['preview']).toBe(true);
    expect(typeof (await preview?.loadComponent?.())).toBe('function');
  });
  it('does not add an ALE navigation guard to bulk payment-reference editing', () => {
    const parent = routes.find((r) => r.path === 'applications-list');
    const route = parent?.children?.find(
      (r) => r.path === ':id/bulk-update-fee/change-payment-reference',
    );
    expect(route).toBeDefined();
    expect(route?.canDeactivate).toBeUndefined();
  });
  it.each([
    ':id/create-entry',
    ':id/update-entry/:entryId',
    ':id/create-entry/change-payment-reference',
    ':id/update-entry/:entryId/change-payment-reference',
  ])('guards unsaved changes on %s', (path) => {
    const parent = routes.find((r) => r.path === 'applications-list');
    expect(
      parent?.children?.find((r) => r.path === path)?.canDeactivate,
    ).toEqual([canLeavePageGuard]);
  });
  it.each([true, false])(
    'delegates report navigation to the component: %s',
    (leave) => {
      const guard = routes.find((route) => route.path === 'reports')
        ?.canDeactivate?.[0] as (component: {
        canLeave: () => boolean;
      }) => boolean;
      const component = { canLeave: jest.fn(() => leave) };
      expect(guard(component)).toBe(leave);
      expect(component.canLeave).toHaveBeenCalledTimes(1);
    },
  );

  it('passes an asynchronous report navigation decision to the router unchanged', () => {
    const decision = of(false);
    const guard = routes.find((route) => route.path === 'reports')
      ?.canDeactivate?.[0] as (component: {
      canLeave: () => Observable<boolean>;
    }) => Observable<boolean>;
    expect(guard({ canLeave: () => decision })).toBe(decision);
  });

  it.each([true, false])(
    'delegates bulk-upload navigation to the component: %s',
    (leave) => {
      const bulkUploadRoute = routes
        .find((route) => route.path === 'applications-list')
        ?.children?.find((route) => route.path === ':id/bulk-upload');
      const guard = bulkUploadRoute?.canDeactivate?.[0] as (component: {
        canLeave: () => boolean;
      }) => boolean;
      const component = { canLeave: jest.fn(() => leave) };

      expect(guard(component)).toBe(leave);
      expect(component.canLeave).toHaveBeenCalledTimes(1);
    },
  );

  it('lazy loads top-level feature routes', async () => {
    const applicationsRoute = routes.find(
      (route) => route.path === 'applications',
    );
    const standardApplicantsRoute = routes
      .find((route) => route.path === 'reference-data')
      ?.children?.find((route) => route.path === 'standard-applicants');
    const standardApplicantsIndexRoute =
      standardApplicantsRoute?.children?.find((route) => route.path === '');
    const standardApplicantsDetailRoute =
      standardApplicantsRoute?.children?.find((route) => route.path === ':id');
    const reportsRoute = routes.find((route) => route.path === 'reports');

    expect(applicationsRoute?.loadComponent).toBeDefined();
    expect(applicationsRoute?.component).toBeUndefined();

    expect(standardApplicantsRoute?.loadComponent).toBeUndefined();
    expect(standardApplicantsRoute?.component).toBeUndefined();
    expect(standardApplicantsIndexRoute?.loadComponent).toBeDefined();
    expect(standardApplicantsIndexRoute?.component).toBeUndefined();
    expect(standardApplicantsDetailRoute?.loadComponent).toBeDefined();
    expect(standardApplicantsDetailRoute?.component).toBeUndefined();

    expect(reportsRoute?.loadComponent).toBeDefined();
    expect(reportsRoute?.component).toBeUndefined();

    for (const route of [
      applicationsRoute,
      standardApplicantsIndexRoute,
      standardApplicantsDetailRoute,
      reportsRoute,
    ]) {
      expect(typeof (await route?.loadComponent?.())).toBe('function');
    }
  });

  it('lazy loads applications-list pages that were previously eager', () => {
    const applicationsListRoute = routes.find(
      (route) => route.path === 'applications-list',
    );
    const childRoutes = applicationsListRoute?.children ?? [];

    const indexRoute = childRoutes.find((route) => route.path === '');
    const detailRoute = childRoutes.find((route) => route.path === ':id');
    const bulkUploadRoute = childRoutes.find(
      (route) => route.path === ':id/bulk-upload',
    );
    const createEntryRoute = childRoutes.find(
      (route) => route.path === ':id/create-entry',
    );
    const updateEntryRoute = childRoutes.find(
      (route) => route.path === ':id/update-entry/:entryId',
    );

    expect(indexRoute?.loadComponent).toBeDefined();
    expect(indexRoute?.component).toBeUndefined();

    expect(detailRoute?.loadComponent).toBeDefined();
    expect(detailRoute?.component).toBeUndefined();

    expect(bulkUploadRoute?.loadComponent).toBeDefined();
    expect(bulkUploadRoute?.component).toBeUndefined();

    expect(createEntryRoute?.loadComponent).toBeDefined();
    expect(createEntryRoute?.component).toBeUndefined();

    expect(updateEntryRoute?.loadComponent).toBeDefined();
    expect(updateEntryRoute?.component).toBeUndefined();
  });
});
