import { Location, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { ApplicationEntriesMoveContext } from '@components/applications-list-entry-detail/util/routing-state-util';
import { PaginationComponent } from '@components/pagination/pagination.component';
import { ReviewConfirmComponent } from '@components/review-confirm/review-confirm.component';
import { SortableTableComponent } from '@components/sortable-table/sortable-table.component';
import { TableComponent } from '@components/table/table.component';
import { APPLICATION_ENTRIES_MOVE_COLUMNS } from '@constants/application-list-detail-bulk-operations/bulk-action';
import { APPLICATIONS_LIST_COLUMNS } from '@constants/applications-list/applications-list.constants';
import { DateTimePipe } from '@core/pipes/dateTime.pipe';
import {
  ApplicationListEntriesApi,
  MoveApplicationListEntriesRequestParams,
  MoveEntriesDto,
} from '@openapi';
import { getProblemText } from '@util/http-error-to-text';
import { sortRows } from '@util/table-sort';
import { ApplicationListRow } from '@util/types/application-list/types';

type MoveConfirmNavState = {
  entriesToMove?: ApplicationEntriesMoveContext[];
  targetList?: ApplicationListRow;
};

/**
 * Move Application List Entries Confirmation
 * Main Component for page /applications-list/:id/move/confirm
 *
 * Functionality:
 * onConfirm():
 * - POST request to move the selected Application List Entries
 * - Redirects to the destination Application List on success
 * - Redirects back to the source Application List on failure
 *
 * goBack():
 * - Navigates back to the Move Application List Entries page
 * - Restores the selected Application List Entries
 */
@Component({
  selector: 'app-move-confirm',
  imports: [
    ReviewConfirmComponent,
    DateTimePipe,
    TableComponent,
    SortableTableComponent,
    PaginationComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './move-confirm.component.html',
})
export class MoveConfirmComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly appListEntryApi = inject(ApplicationListEntriesApi);

  columns = APPLICATIONS_LIST_COLUMNS;
  columnsEntries = APPLICATION_ENTRIES_MOVE_COLUMNS;

  private readonly navState: MoveConfirmNavState | undefined =
    isPlatformBrowser(this.platformId)
      ? (this.location.getState() as MoveConfirmNavState)
      : undefined;

  originalListId = this.route.snapshot.paramMap.get('id');
  targetList: ApplicationListRow | undefined = this.navState?.targetList;
  entriesToMove: ApplicationEntriesMoveContext[] =
    this.navState?.entriesToMove ?? [];

  private readonly pageSize = 10;
  readonly currentPage = signal(0);
  readonly totalPages = computed(() =>
    Math.ceil(this.entriesToMove.length / this.pageSize),
  );

  readonly moveSort = signal<{ key: string; direction: 'asc' | 'desc' }>({
    key: '',
    direction: 'asc',
  });

  showPagination = computed(() => this.entriesToMove.length > this.pageSize);

  readonly sortedRows = computed(() => {
    const { key, direction } = this.moveSort();
    const rows = this.entriesToMove;
    return key ? sortRows(rows, { key, direction }) : rows;
  });

  readonly paginatedRows = computed(() => {
    const start = this.currentPage() * this.pageSize;
    return this.sortedRows().slice(start, start + this.pageSize);
  });

  get canConfirmMove(): boolean {
    const targetId = this.route.snapshot.queryParamMap?.get('targetListId');
    return (
      !!this.originalListId &&
      !!this.targetList?.id &&
      this.targetList.id !== this.originalListId &&
      (!targetId || targetId === this.targetList.id) &&
      this.entriesToMove.length > 0
    );
  }

  ngOnInit(): void {
    if (!this.canConfirmMove) {
      this.goBack();
    }
  }

  onConfirm(): void {
    const targetList = this.targetList;
    const listId = this.originalListId;

    if (!targetList || !listId || !this.canConfirmMove) {
      this.goBack();
      return;
    }

    const entriesToMoveIds = [
      ...new Set(this.entriesToMove.map((entry) => entry.id)),
    ];

    const moveParams: MoveEntriesDto = {
      targetListId: targetList.id,
      entryIds: entriesToMoveIds as unknown as Set<string>,
    };

    const params: MoveApplicationListEntriesRequestParams = {
      listId,
      moveEntriesDto: moveParams,
    };

    // POST /application-lists/{listId}/entries/move
    this.appListEntryApi.moveApplicationListEntries(params).subscribe({
      next: () => {
        void this.router.navigate(['/applications-list', this.targetList?.id], {
          queryParams: { moveEntriesSuccessful: true },
        });
      },
      error: (err: unknown) => {
        const errorPayload = getProblemText(err);

        void this.router.navigate(['/applications-list', this.originalListId], {
          queryParams: {
            move: 'error',
          },
          state: {
            moveError: errorPayload,
          },
        });
      },
    });
  }

  goBack(): void {
    const listId = this.originalListId;
    if (!listId) {
      void this.router.navigate(['/applications-list']);
      return;
    }

    if (!this.entriesToMove.length) {
      void this.router.navigate(['/applications-list', listId], {
        replaceUrl: true,
      });
      return;
    }

    void this.router.navigate(['/applications-list', listId, 'move'], {
      state: {
        entriesToMove: this.entriesToMove,
      },
    });
  }

  onSortChange(sort: { key: string; direction: 'desc' | 'asc' }): void {
    this.moveSort.set(sort);
    this.currentPage.set(0);
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
  }
}
