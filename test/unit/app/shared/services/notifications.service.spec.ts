import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { HANDLE_ERROR_LOCALLY } from '@context/local-error-context';
import {
  NotificationsService,
  outstandingListsFilter,
} from '@services/notifications.service';
import { SessionService } from '@services/session.service';

const example = {
  id: '00000000-0000-4000-8000-000000000001',
  date: '2026-01-01',
  time: '10:00',
  description: 'Synthetic list',
  location: 'Test court',
  status: 'OPEN',
};
const result = (total = 1, content = [example]) => ({
  content,
  totalElements: total,
  pageNumber: 0,
  pageSize: 20,
  elementsOnPage: content.length,
});

describe('outstandingListsFilter', () => {
  it.each([
    ['2026-12-24T12:00:00Z', '2026-11-23'],
    ['2026-06-01T23:30:00Z', '2026-05-02'],
    ['2026-03-29T23:30:00Z', '2026-02-27'],
    ['2026-10-26T00:30:00Z', '2026-09-25'],
    ['2028-03-31T12:00:00Z', '2028-02-29'],
  ])(
    'uses an inclusive cutoff older than 30 London calendar days at %s',
    (now, cutoff) => {
      expect(outstandingListsFilter(new Date(now))).toEqual({
        status: 'OPEN',
        dateFrom: '1900-01-01',
        dateTo: cutoff,
      });
    },
  );
});

describe('NotificationsService', () => {
  let service: NotificationsService;
  let http: HttpTestingController;
  let session: SessionService;
  let events: Subject<NavigationEnd>;
  let router: Router;

  function setup(platform = 'browser', authenticated = true) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: platform },
      ],
    });
    router = TestBed.inject(Router);
    events = new Subject<NavigationEnd>();
    jest.spyOn(router, 'events', 'get').mockReturnValue(events);
    jest.spyOn(router, 'url', 'get').mockReturnValue('/notifications');
    session = TestBed.inject(SessionService);
    session.setAuthenticated(authenticated);
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(NotificationsService);
    TestBed.tick();
  }
  function request() {
    return http.expectOne((req) => req.url.endsWith('/application-lists'));
  }
  function navigate(url: string) {
    events.next(new NavigationEnd(1, url, url));
    TestBed.tick();
  }
  afterEach(() => {
    http?.verify();
    jest.restoreAllMocks();
  });

  it('requests open, old lists sorted by date and uses the total across pages', () => {
    setup();
    const req = request();
    expect(req.request.params.get('status')).toBe('OPEN');
    expect(req.request.params.get('dateFrom')).toBe('1900-01-01');
    expect(req.request.params.get('dateTo')).toBe(
      outstandingListsFilter().dateTo,
    );
    expect(req.request.params.get('sort')).toBe('date,asc');
    expect(req.request.params.get('pageSize')).toBe('20');
    expect(req.request.transferCache).toBe(false);
    expect(req.request.context.get(HANDLE_ERROR_LOCALLY)).toBe(true);
    req.flush(result(41));
    expect(service.count()).toBe(41);
    expect(service.totalPages()).toBe(3);
    expect(service.reminders()).toHaveLength(1);
    expect(service.reminders()[0].age).toMatch(/days ago$/);
  });

  it('retains the last successful count throughout navigation refreshes', () => {
    setup();
    request().flush(result(41));
    navigate('/applications-list');
    const pending = request();
    expect(service.loading()).toBe(true);
    expect(service.count()).toBe(41);
    navigate('/notifications');
    expect(pending.cancelled).toBe(true);
    expect(service.count()).toBe(41);
    request().flush(result(40));
    expect(service.count()).toBe(40);
  });

  it('invalidates the previous count if its refresh fails, and restores it on retry', () => {
    setup();
    request().flush(result(41));
    navigate('/applications-list');
    request().flush({}, { status: 503, statusText: 'Unavailable' });
    expect(service.count()).toBeNull();
    service.refresh();
    TestBed.tick();
    request().flush(result(40));
    expect(service.count()).toBe(40);
  });

  it('clears the previous count on navigation to sign in', () => {
    setup();
    request().flush(result(41));
    navigate('/login');
    expect(service.count()).toBeNull();
    http.expectNone((req) => req.url.endsWith('/application-lists'));
  });

  it.each([
    ['description', 'asc', 'description,asc'],
    ['location', 'desc', 'location,desc'],
    ['date', 'desc', 'date,desc'],
    ['age', 'asc', 'date,desc'],
    ['age', 'desc', 'date,asc'],
    ['unsupported', 'asc', 'date,asc'],
  ] as const)('sorts all API results by %s %s', (key, direction, expected) => {
    setup();
    request().flush(result(41));
    service.setSort({ key, direction });
    service.setPage(1);
    TestBed.tick();
    const req = request();
    expect(req.request.params.get('sort')).toBe(expected);
    expect(req.request.params.get('pageNumber')).toBe('1');
    expect(service.reminders()).toHaveLength(1);
    req.flush(result(41));
    expect(service.count()).toBe(41);
  });

  it('loads subsequent pages without losing the global count', () => {
    setup();
    request().flush(result(41));
    service.setPage(1);
    TestBed.tick();
    const req = request();
    expect(req.request.params.get('pageNumber')).toBe('1');
    req.flush(result(41));
    expect(service.pageNumber()).toBe(1);
    expect(service.count()).toBe(41);
  });

  it('requests only one record for the count away from notifications and refreshes on return', () => {
    setup();
    request().flush(result(2));
    navigate('/applications-list');
    const req = request();
    expect(req.request.params.get('pageSize')).toBe('1');
    req.flush(result(1));
    expect(service.count()).toBe(1);
    expect(service.reminders()).toEqual([]);
    navigate('/notifications');
    request().flush(result(1));
    expect(service.count()).toBe(1);
  });

  it.each(['isCloseSuccess=true', 'delete=success'])(
    'updates the count on the existing %s completion navigation',
    (flag) => {
      setup();
      request().flush(result(1));
      navigate(`/applications-list?${flag}`);
      request().flush(result(0, []));
      expect(service.count()).toBe(0);
      navigate('/notifications');
      request().flush(result(0, []));
      expect(service.reminders()).toEqual([]);
    },
  );

  it('retains an outstanding list when returning after an unsuccessful action', () => {
    setup();
    request().flush(result(1));
    navigate('/applications-list/example?close=error');
    request().flush(result(1));
    expect(service.count()).toBe(1);
  });

  it('cancels stale requests when changing pages', () => {
    setup();
    const stale = request();
    service.setPage(1);
    TestBed.tick();
    expect(stale.cancelled).toBe(true);
    request().flush(result(21));
    expect(service.count()).toBe(21);
  });

  it('clears data and cancels pending requests when the session ends', () => {
    setup();
    request().flush(result(1));
    service.refresh();
    TestBed.tick();
    const pending = request();
    session.setAuthenticated(false);
    TestBed.tick();
    expect(pending.cancelled).toBe(true);
    expect(service.count()).toBeNull();
    expect(service.reminders()).toEqual([]);
    http.expectNone((req) => req.url.endsWith('/application-lists'));
  });

  it.each([
    ['server', true],
    ['browser', false],
  ])(
    'does not fetch on %s with authenticated=%s',
    (platform, authenticated) => {
      setup(platform, authenticated);
      http.expectNone((req) => req.url.endsWith('/application-lists'));
      expect(service.count()).toBeNull();
    },
  );

  it('does not turn a failed request into a zero count and allows retry', () => {
    setup();
    request().flush({}, { status: 503, statusText: 'Unavailable' });
    expect(service.error()).toBe(true);
    expect(service.count()).toBeNull();
    expect(service.loading()).toBe(false);
    service.refresh();
    TestBed.tick();
    request().flush(result(0, []));
    expect(service.error()).toBe(false);
    expect(service.count()).toBe(0);
  });

  it('loads the last available page when removals leave the current page out of range', () => {
    setup();
    request().flush(result(41));
    service.setSort({ key: 'location', direction: 'desc' });
    service.setPage(2);
    TestBed.tick();
    request().flush(result(21, []));
    TestBed.tick();
    const corrected = request();
    expect(corrected.request.params.get('pageNumber')).toBe('1');
    expect(corrected.request.params.get('sort')).toBe('location,desc');
    corrected.flush(result(21));
    expect(service.pageNumber()).toBe(1);
  });

  it('resets to page one when changing sort and preserves sorting between pages', () => {
    setup();
    request().flush(result(41));
    service.setPage(2);
    TestBed.tick();
    request().flush(result(41));
    service.setSort({ key: 'age', direction: 'desc' });
    TestBed.tick();
    const sorted = request();
    expect(sorted.request.params.get('pageNumber')).toBe('0');
    expect(sorted.request.params.get('sort')).toBe('date,asc');
    sorted.flush(result(41));
    service.setPage(1);
    TestBed.tick();
    const secondPage = request();
    expect(secondPage.request.params.get('pageNumber')).toBe('1');
    expect(secondPage.request.params.get('sort')).toBe('date,asc');
    secondPage.flush(result(41));
  });

  it('starts with the default view when returning to notifications', () => {
    setup();
    request().flush(result(41));
    service.setSort({ key: 'location', direction: 'desc' });
    service.setPage(1);
    TestBed.tick();
    request().flush(result(41));
    navigate('/applications-list');
    request().flush(result(41));
    navigate('/notifications');
    const req = request();
    expect(req.request.params.get('pageNumber')).toBe('0');
    expect(req.request.params.get('sort')).toBe('date,asc');
    req.flush(result(41));
  });

  it('ignores legacy URL sort and pagination parameters', () => {
    setup();
    request().flush(result(41));
    navigate('/notifications?page=2&sort=age&direction=desc');
    const req = request();
    expect(req.request.params.get('pageNumber')).toBe('0');
    expect(req.request.params.get('sort')).toBe('date,asc');
    req.flush(result(41));
  });

  it.each([-1, NaN, 1.5, Infinity])('ignores invalid page %s', (page) => {
    setup();
    request().flush(result(1));
    service.setPage(page);
    TestBed.tick();
    expect(service.pageNumber()).toBe(0);
    http.expectNone((req) => req.url.endsWith('/application-lists'));
  });
});
