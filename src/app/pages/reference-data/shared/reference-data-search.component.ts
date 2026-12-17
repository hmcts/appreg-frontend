import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  contentChild,
  input,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { ReferenceDataSearchView } from './reference-data-search.base';

import { DateInputComponent } from '@components/date-input/date-input.component';
import { ErrorSummaryComponent } from '@components/error-summary/error-summary.component';
import { PaginationComponent } from '@components/pagination/pagination.component';
import {
  SortableTableComponent,
  TableColumn,
} from '@components/sortable-table/sortable-table.component';
import { TextInputComponent } from '@components/text-input/text-input.component';
import { Row } from '@core-types/table/row.types';

@Component({
  selector: 'app-reference-data-search',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    NgTemplateOutlet,
    DateInputComponent,
    ErrorSummaryComponent,
    PaginationComponent,
    SortableTableComponent,
    TextInputComponent,
  ],
  templateUrl: './reference-data-search.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReferenceDataSearchComponent {
  readonly search = input.required<ReferenceDataSearchView>();
  readonly heading = input.required<string>();
  readonly tableId = input.required<string>();
  readonly columns = input.required<TableColumn[]>();
  readonly codeField = input<'code' | 'reference'>('code');
  readonly nameField = input<'name' | 'title' | 'description'>('title');
  readonly actions =
    contentChild<TemplateRef<{ $implicit: Row }>>('actionsTemplate');
}
