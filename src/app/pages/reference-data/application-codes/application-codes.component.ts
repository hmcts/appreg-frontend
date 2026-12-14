import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { ReferenceCodeSearchBase } from '../shared/reference-code-search.base';
import { ReferenceDataSearchComponent } from '../shared/reference-data-search.component';

import {
  ApplicationCodeRow,
  ApplicationCodesStateService,
} from './application-codes-state.service';

import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { TableColumn } from '@components/sortable-table/sortable-table.component';
import { ApplicationCodesApi } from '@openapi';
import { toApplicationCodeSortKey } from '@util/application-code-sort-map';

@Component({
  selector: 'app-reference-application-codes',
  standalone: true,
  imports: [ReferenceDataSearchComponent, HelpDetailsComponent],
  templateUrl: './application-codes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationCodesComponent extends ReferenceCodeSearchBase<ApplicationCodeRow> {
  private readonly api = inject(ApplicationCodesApi);
  private readonly router = inject(Router);
  readonly columns: TableColumn[] = [
    { header: 'Code', field: 'code', sortable: true },
    { header: 'Title', field: 'title', sortable: true },
    { header: 'Fee', field: 'isFeeDue', sortable: true },
    { header: 'Actions', field: 'actions', sortable: false },
  ];

  constructor() {
    super();
    this.initialiseCodeSearch({
      store: inject(ApplicationCodesStateService),
      loadPage: (request) => this.api.getApplicationCodes(request),
      sortKey: toApplicationCodeSortKey,
      toRow: (item, date) => ({
        code: item.applicationCode,
        title: item.title,
        isFeeDue: item.isFeeDue ? 'Yes' : 'No',
        applicationCodeId: item.applicationCodeId,
        date,
      }),
    });
  }
  view(row: ApplicationCodeRow): void {
    if (!row.applicationCodeId) {
      return;
    }
    void this.router.navigate(
      ['/reference-data/application-codes', row.applicationCodeId],
      { queryParams: { date: row.date } },
    );
  }
}
