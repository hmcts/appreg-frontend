import { isPlatformBrowser } from '@angular/common';
import { HttpContext } from '@angular/common/http';
import {
  Injectable,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

import { HANDLE_ERROR_LOCALLY } from '@context/local-error-context';
import {
  ApplicationListGetFilterDto,
  ApplicationListGetSummaryDto,
  ApplicationListStatus,
  ApplicationListsApi,
} from '@openapi';
import { SessionService } from '@services/session.service';
import {
  applicationListAge,
  londonCalendarDate,
} from '@util/application-list-age';

export type NotificationSort = {
  key: 'description' | 'location' | 'date' | 'age';
  direction: 'asc' | 'desc';
};

const PAGE_SIZE = 20;
const REMINDER_AFTER_DAYS = 30;

export function outstandingListsFilter(
  now = new Date(),
): ApplicationListGetFilterDto {
  return {
    status: ApplicationListStatus.OPEN,
    // The API DateValidator accepts dates from 1900 and requires both range bounds.
    dateFrom: '1900-01-01',
    dateTo: new Date(
      londonCalendarDate(now) - (REMINDER_AFTER_DAYS + 1) * 86_400_000,
    )
      .toISOString()
      .slice(0, 10),
  };
}

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly api = inject(ApplicationListsApi);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly revision = signal(0);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  private readonly _count = signal<number | null>(null);
  private readonly _lists = signal<ApplicationListGetSummaryDto[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal(false);
  private readonly _pageNumber = signal(0);
  private readonly _sort = signal<NotificationSort>({
    key: 'date',
    direction: 'asc',
  });
  readonly sort = this._sort.asReadonly();
  private readonly loadedAt = signal(new Date());
  readonly count = this._count.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly pageNumber = this._pageNumber.asReadonly();
  readonly totalPages = computed(() =>
    Math.ceil((this.count() ?? 0) / PAGE_SIZE),
  );
  readonly reminders = computed(() =>
    this._lists().map((list) => ({
      ...list,
      age: applicationListAge(list.date, list.status, this.loadedAt())?.label,
    })),
  );

  constructor() {
    effect((onCleanup) => {
      const url = this.url();
      const authenticated = this.session.isAuthenticated();
      this.revision();
      untracked(() => {
        this._error.set(false);
        this._loading.set(false);
        if (
          !this.browser ||
          !authenticated ||
          url.split(/[?#]/)[0] === '/login'
        ) {
          this._count.set(null);
          this._lists.set([]);
          this.resetView();
          return;
        }
        const isNotifications = url.split(/[?#]/)[0] === '/notifications';
        if (!isNotifications) {
          this._lists.set([]);
          this.resetView();
        }
        const { key, direction } = this._sort();
        // Greater age means an earlier scheduled date, so invert the API direction.
        const apiDirection =
          key === 'age' ? (direction === 'asc' ? 'desc' : 'asc') : direction;
        const pageNumber = this._pageNumber();
        const now = new Date();
        // Keep the last successful total visible while navigation refreshes it.
        this._loading.set(true);
        const subscription = this.api
          .getApplicationLists(
            {
              filter: outstandingListsFilter(now),
              pageNumber,
              pageSize: isNotifications ? PAGE_SIZE : 1,
              sort: [
                isNotifications
                  ? `${key === 'age' ? 'date' : key},${apiDirection}`
                  : 'date,asc',
              ],
            },
            'body',
            false,
            {
              transferCache: false,
              context: new HttpContext().set(HANDLE_ERROR_LOCALLY, true),
            },
          )
          .subscribe({
            next: (page) => {
              const lastPage = Math.max(
                0,
                Math.ceil(page.totalElements / PAGE_SIZE) - 1,
              );
              if (isNotifications && pageNumber > lastPage) {
                this.setPage(lastPage);
                return;
              }
              this.loadedAt.set(now);
              this._count.set(page.totalElements);
              this._lists.set(isNotifications ? page.content : []);
              this._loading.set(false);
            },
            error: () => {
              // A failed refresh invalidates the previous total; unknown is not zero.
              this._count.set(null);
              this._lists.set([]);
              this._error.set(true);
              this._loading.set(false);
            },
          });
        onCleanup(() => subscription.unsubscribe());
      });
    });
  }

  setSort(sort: { key: string; direction: 'asc' | 'desc' }): void {
    const key =
      sort.key === 'description' ||
      sort.key === 'location' ||
      sort.key === 'age'
        ? sort.key
        : 'date';
    this._sort.set({ key, direction: sort.direction });
    this._pageNumber.set(0);
    this.refresh();
  }

  setPage(page: number): void {
    if (!Number.isSafeInteger(page) || page < 0 || page > 2_147_483_646) {
      return;
    }
    this._pageNumber.set(page);
    this.refresh();
  }

  private resetView(): void {
    this._pageNumber.set(0);
    this._sort.set({ key: 'date', direction: 'asc' });
  }

  refresh(): void {
    this.revision.update((value) => value + 1);
  }
}
