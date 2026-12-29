import { provideLocationMocks } from '@angular/common/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { ServiceNavigationComponent } from '@components/service-navigation/service-navigation.component';
import { HeaderService } from '@services/header.service';
import { NotificationsService } from '@services/notifications.service';
import { SessionService } from '@services/session.service';

@Component({ standalone: true, template: '' })
class DummyComponent {}

class MockSessionService {
  readonly isAuthenticated = signal(true);
}

class MockHeaderService {
  private readonly _isVisible = signal(true);
  readonly isVisible = this._isVisible.asReadonly();

  // convenience for tests
  setVisible(v: boolean): void {
    this._isVisible.set(v);
  }
}

describe('ServiceNavigationComponent', () => {
  let fixture: ComponentFixture<ServiceNavigationComponent>;
  let component: ServiceNavigationComponent;
  let router: Router;
  let session: MockSessionService;
  let header: MockHeaderService;

  beforeEach(async () => {
    session = new MockSessionService();
    header = new MockHeaderService();

    await TestBed.configureTestingModule({
      imports: [ServiceNavigationComponent, DummyComponent],
      providers: [
        provideRouter([
          { path: '', component: DummyComponent },
          { path: 'login', component: DummyComponent },
          { path: 'lists', component: DummyComponent },
          ...[
            'applications-list',
            'applications',
            'reference-data',
            'reports',
            'notifications',
          ].map((path) => ({
            path,
            children: [
              { path: '', component: DummyComponent },
              { path: 'detail', component: DummyComponent },
            ],
          })),
        ]),
        provideLocationMocks(),
        {
          provide: NotificationsService,
          useValue: { count: signal<number | null>(12) },
        },
        { provide: SessionService, useValue: session },
        { provide: HeaderService, useValue: header },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  afterEach(() => {
    document.cookie =
      'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    jest.restoreAllMocks();
  });

  async function createAt(url: string) {
    await router.navigateByUrl(url);
    fixture = TestBed.createComponent(ServiceNavigationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('creates and computes initial state on non-login route', async () => {
    await createAt('/');

    expect(component).toBeTruthy();
    expect(component.isLoginPage()).toBe(false);
    expect(component.showMenu()).toBe(true);
  });

  it('computes isLoginPage based on current router URL', async () => {
    await createAt('/login');

    expect(component.isLoginPage()).toBe(true);
    expect(component.showMenu()).toBe(false);
  });

  it('updates isLoginPage when navigating', async () => {
    await createAt('/');

    await router.navigateByUrl('/login');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.isLoginPage()).toBe(true);
    expect(component.showMenu()).toBe(false);

    await router.navigateByUrl('/lists');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.isLoginPage()).toBe(false);
    expect(component.showMenu()).toBe(true);
  });

  it('showMenu becomes false when unauthenticated', async () => {
    await createAt('/lists');
    expect(component.showMenu()).toBe(true);

    session.isAuthenticated.set(false);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.showMenu()).toBe(false);
  });

  it('showMenu becomes false when header is hidden', async () => {
    await createAt('/lists');
    expect(component.showMenu()).toBe(true);

    header.setVisible(false);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.showMenu()).toBe(false);
  });

  it('links to Reference data from the main menu', async () => {
    await createAt('/reference-data/detail');
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector(
      'a[href="/reference-data"]',
    ) as HTMLAnchorElement;
    expect(link.textContent?.trim()).toBe('Reference data');
    expect(link.getAttribute('aria-current')).toBe('true');
    expect(
      fixture.nativeElement.querySelector('a[href="/standard-applicants"]'),
    ).toBeNull();
  });

  it('links to notifications with the outstanding total and active-page state', async () => {
    await createAt('/notifications');
    const link = fixture.nativeElement.querySelector(
      'a[href="/notifications"]',
    ) as HTMLAnchorElement;
    expect(
      link.querySelector('.moj-notification-badge [aria-hidden]')?.textContent,
    ).toBe('12');
    expect(link.textContent).toContain('outstanding lists');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it.each([1, 98, 99, 120])(
    'renders the MoJ badge for %s outstanding lists',
    async (count) => {
      const notifications = TestBed.inject(NotificationsService);
      (notifications.count as ReturnType<typeof signal<number | null>>).set(
        count,
      );
      await createAt('/notifications');
      const badge = fixture.nativeElement.querySelector(
        '.moj-notification-badge',
      ) as HTMLElement;
      expect(badge.querySelector('[aria-hidden="true"]')?.textContent).toBe(
        count >= 99 ? '99+' : String(count),
      );
      expect(badge.querySelector('.govuk-visually-hidden')?.textContent).toBe(
        `(${count} outstanding ${count === 1 ? 'list' : 'lists'})`,
      );
    },
  );

  it('hides the badge at zero while keeping the notifications link', async () => {
    const notifications = TestBed.inject(NotificationsService);
    (notifications.count as ReturnType<typeof signal<number | null>>).set(0);
    await createAt('/notifications');
    expect(
      fixture.nativeElement.querySelector('.moj-notification-badge'),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector('a[href="/notifications"]'),
    ).not.toBeNull();
  });

  it('keeps the notifications link without a count when the total is unknown', async () => {
    const notifications = TestBed.inject(NotificationsService);
    (notifications.count as ReturnType<typeof signal<number | null>>).set(null);
    await createAt('/applications-list');
    const link = fixture.nativeElement.querySelector(
      'a[href="/notifications"]',
    ) as HTMLAnchorElement;
    expect(link.textContent?.trim()).toBe('Notifications');
  });

  it('renders sign out as a POST form', async () => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/';
    await createAt('/lists');

    const form = fixture.nativeElement.querySelector(
      'form[action="/sso/logout"]',
    ) as HTMLFormElement | null;
    const csrfInput = form?.querySelector(
      'input[name="_csrf"]',
    ) as HTMLInputElement | null;
    const button = form?.querySelector('button[type="submit"]');

    expect(form?.getAttribute('action')).toBe('/sso/logout');
    expect(form?.getAttribute('method')).toBe('post');
    expect(csrfInput?.getAttribute('type')).toBe('hidden');
    expect(csrfInput?.value).toBe('test-token');
    expect(button?.classList.contains('govuk-service-navigation__link')).toBe(
      true,
    );
    expect(button?.textContent?.trim()).toBe('Sign out');
  });

  it.each(['applications-list', 'applications', 'reference-data', 'reports'])(
    'marks only the current %s link and clears the previous state on navigation',
    async (path) => {
      await createAt('/');
      for (const destination of [path, 'login', `${path}?page=2#results`]) {
        await router.navigateByUrl(`/${destination}`);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const current =
          fixture.nativeElement.querySelectorAll('a[aria-current]');
        expect(current).toHaveLength(destination === 'login' ? 0 : 1);
        if (destination !== 'login') {
          expect(current[0].getAttribute('href')).toBe(`/${path}`);
          expect(current[0].getAttribute('aria-current')).toBe('page');
          expect(
            current[0]
              .closest('li')
              .classList.contains('govuk-service-navigation__item--active'),
          ).toBe(true);
        }
      }
    },
  );

  it.each(['applications-list', 'applications', 'reference-data'])(
    'marks %s as the current section on a child page',
    async (path) => {
      await createAt(`/${path}/detail`);
      fixture.detectChanges();
      const current = fixture.nativeElement.querySelectorAll('a[aria-current]');
      expect(current).toHaveLength(1);
      expect(current[0].getAttribute('href')).toBe(`/${path}`);
      expect(current[0].getAttribute('aria-current')).toBe('true');
    },
  );

  it('does not mark Reports as current on an unmatched child page', async () => {
    await createAt('/reports/detail');
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelectorAll('a[aria-current]'),
    ).toHaveLength(0);
  });
});
