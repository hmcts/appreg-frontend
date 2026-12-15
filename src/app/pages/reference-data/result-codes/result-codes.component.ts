import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { ReferenceCodeSearchBase } from '../shared/reference-code-search.base';
import { ReferenceDataSearchComponent } from '../shared/reference-data-search.component';

import {
  ResultCodeRow,
  ResultCodesStateService,
} from './result-codes-state.service';

import { HelpDetailsComponent } from '@components/help-details/help-details.component';
import { TableColumn } from '@components/sortable-table/sortable-table.component';
import { ResultCodesApi } from '@openapi';

@Component({
  selector: 'app-reference-result-codes',
  standalone: true,
  imports: [ReferenceDataSearchComponent, HelpDetailsComponent],
  templateUrl: './result-codes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultCodesComponent extends ReferenceCodeSearchBase<ResultCodeRow> {
  private readonly api = inject(ResultCodesApi);
  private readonly router = inject(Router);
  readonly columns: TableColumn[] = [
    { header: 'Code', field: 'code', sortable: true },
    { header: 'Title', field: 'title', sortable: true },
    { header: 'Actions', field: 'actions', sortable: false },
  ];

  constructor() {
    super();
    this.initialiseCodeSearch({
      store: inject(ResultCodesStateService),
      loadPage: (request) => this.api.getResultCodes(request),
      sortKey: (key) => (key === 'title' ? 'title' : 'code'),
      toRow: (item) => ({
        code: item.resultCode,
        title: item.title,
        resultCodeId: item.id,
      }),
    });
  }

  view(row: ResultCodeRow): void {
    if (!row.resultCodeId) {
      return;
    }

    void this.router.navigate([
      '/reference-data/result-codes',
      row.resultCodeId,
    ]);
  }
}
