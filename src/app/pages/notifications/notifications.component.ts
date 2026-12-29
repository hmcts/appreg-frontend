import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { ErrorSummaryComponent } from '@components/error-summary/error-summary.component';
import { PaginationComponent } from '@components/pagination/pagination.component';
import {
  SortableTableComponent,
  TableColumn,
} from '@components/sortable-table/sortable-table.component';
import { DateTimePipe } from '@core/pipes/dateTime.pipe';
import { NotificationsService } from '@services/notifications.service';

@Component({
  selector: 'app-notifications',
  imports: [
    RouterLink,
    DateTimePipe,
    PaginationComponent,
    ErrorSummaryComponent,
    SortableTableComponent,
  ],
  templateUrl: './notifications.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class NotificationsComponent {
  readonly notifications = inject(NotificationsService);
  readonly columns: TableColumn[] = [
    {
      header: 'Application list',
      field: 'description',
      sortable: false,
      minWidth: '18rem',
      maxWidth: '28rem',
      wrap: true,
    },
    {
      header: 'Court or location',
      field: 'location',
      sortable: true,
      minWidth: '14rem',
      maxWidth: '22rem',
      wrap: true,
    },
    {
      header: 'Scheduled date',
      field: 'date',
      sortable: true,
      minWidth: '12rem',
      maxWidth: '14rem',
      wrap: false,
    },
    {
      header: 'Age',
      field: 'age',
      sortable: true,
      minWidth: '8rem',
      maxWidth: '10rem',
      wrap: false,
    },
  ];
  private readonly heading =
    viewChild<ElementRef<HTMLHeadingElement>>('heading');

  changeSort(sort: { key: string; direction: 'asc' | 'desc' }): void {
    this.notifications.setSort(sort);
  }

  changePage(page: number): void {
    this.heading()?.nativeElement.focus();
    this.notifications.setPage(page);
  }
}
