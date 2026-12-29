import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { NotificationsComponent } from '@components/notifications/notifications.component';
import {
  NotificationSort,
  NotificationsService,
} from '@services/notifications.service';

const example = {
  id: '00000000-0000-4000-8000-000000000001',
  description: 'Synthetic outstanding list',
  location: 'Test court',
  date: '2026-11-01',
  age: '53 days ago',
};

describe('NotificationsComponent', () => {
  let fixture: ComponentFixture<NotificationsComponent>;
  let state: {
    count: ReturnType<typeof signal<number | null>>;
    loading: ReturnType<typeof signal<boolean>>;
    error: ReturnType<typeof signal<boolean>>;
    reminders: ReturnType<typeof signal<(typeof example)[]>>;
    pageNumber: ReturnType<typeof signal<number>>;
    totalPages: ReturnType<typeof signal<number>>;
    sort: ReturnType<typeof signal<NotificationSort>>;
    refresh: jest.Mock;
    setSort: jest.Mock;
    setPage: jest.Mock;
  };
  beforeEach(async () => {
    state = {
      count: signal<number | null>(1),
      loading: signal(false),
      error: signal(false),
      reminders: signal([example]),
      pageNumber: signal(0),
      totalPages: signal(1),
      sort: signal<NotificationSort>({ key: 'date', direction: 'asc' }),
      refresh: jest.fn(),
      setSort: jest.fn(),
      setPage: jest.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [
        provideRouter([]),
        { provide: NotificationsService, useValue: state },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(NotificationsComponent);
    fixture.detectChanges();
  });

  it('renders an outstanding list in the table with a linked title', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toBe('Notifications');
    expect(el.querySelector('tbody tr')?.textContent).toContain('Test court');
    expect(el.textContent).toContain('53 days ago');
    expect(el.textContent).toContain('list remains open');
    expect(el.querySelector('a')?.getAttribute('href')).toBe(
      `/applications-list/${example.id}`,
    );
    expect(el.querySelectorAll('th[scope="col"]')).toHaveLength(4);
    expect(el.querySelector('thead th:first-child button')).toBeNull();
    expect(
      el.querySelector('th[aria-sort="ascending"]')?.textContent,
    ).toContain('Scheduled date');
  });

  it('sorts from the location header and resets pagination', () => {
    const navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    (
      fixture.nativeElement.querySelector('thead button') as HTMLButtonElement
    ).click();
    expect(state.setSort).toHaveBeenCalledWith({
      key: 'location',
      direction: 'asc',
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('keeps table headers mounted while results refresh', () => {
    const header = fixture.nativeElement.querySelector('thead button');
    state.loading.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('thead button')).toBe(header);
    expect(fixture.nativeElement.textContent).toContain(
      'Loading notifications',
    );
  });

  it('shows an empty state only after a successful response', () => {
    state.count.set(0);
    state.reminders.set([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'There are no outstanding application list reminders',
    );
    state.count.set(null);
    state.loading.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Loading notifications',
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'There are no outstanding',
    );
  });

  it('does not show an empty table while the first page loads with a retained count', () => {
    state.count.set(21);
    state.reminders.set([]);
    state.loading.set(true);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('app-sortable-table'),
    ).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Loading notifications',
    );
    expect(fixture.nativeElement.textContent).not.toContain('No results found');
  });

  it('shows an actionable error and retries', () => {
    state.count.set(null);
    state.error.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Notifications could not be loaded',
    );
    (
      fixture.nativeElement.querySelector(
        '#retry-notifications',
      ) as HTMLButtonElement
    ).click();
    expect(state.refresh).toHaveBeenCalledTimes(1);
  });

  it('changes the requested page without navigation and focuses the heading', () => {
    state.count.set(21);
    state.totalPages.set(2);
    fixture.detectChanges();
    document.body.appendChild(fixture.nativeElement);
    const navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    (
      fixture.nativeElement.querySelector(
        'a[aria-label="Page 2"]',
      ) as HTMLAnchorElement
    ).click();
    expect(state.setPage).toHaveBeenCalledWith(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('h1'),
    );
    fixture.nativeElement.remove();
  });
});
