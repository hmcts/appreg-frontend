import { Location, isPlatformBrowser } from '@angular/common';
import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { AlertComponent } from '@components/alert/alert.component';
import { ApplicationListAgeComponent } from '@components/application-list-age/application-list-age.component';
import { ReviewConfirmComponent } from '@components/review-confirm/review-confirm.component';
import { TableComponent } from '@components/table/table.component';
import { APPLICATIONS_LIST_COLUMNS } from '@constants/applications-list/applications-list.constants';
import { IF_MATCH } from '@context/concurrency-context';
import { ApplicationListsApi } from '@openapi';
import { AppListNavState } from '@shared-types/applications-list/applications-list-form';
import { ApplicationListRow } from '@util/types/application-list/types';

type CloseErrorNavigationState = {
  status?: number;
  title?: string;
  detail?: string;
};

/**
 * Close Application List
 * Main Component for page /applications-list/:id/close
 *
 * Functionality:
 * onConfirm():
 * - PUT request to close the selected Application List
 * - Sends the prepared update payload with concurrency headers
 * - Redirects back to /applications-list with success or error status
 *
 * goBack():
 * - Navigates back to the Application List details page without closing the list
 */
@Component({
  selector: 'app-applications-list-close',
  imports: [
    ReviewConfirmComponent,
    TableComponent,
    ApplicationListAgeComponent,
    AlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './applications-list-close.component.html',
})
export class ApplicationsListCloseComponent implements OnInit {
  private readonly appListsApi = inject(ApplicationListsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly platformId = inject(PLATFORM_ID);

  idFromUrl = this.route.snapshot.paramMap.get('id');

  private readonly navState: AppListNavState | undefined = isPlatformBrowser(
    this.platformId,
  )
    ? (this.location.getState() as AppListNavState)
    : undefined;

  private readonly closeRequest = this.navState?.closeRequest;
  listToClose: ApplicationListRow | undefined = this.navState?.listRow;

  readonly columns = APPLICATIONS_LIST_COLUMNS;

  get confirmationRows(): ApplicationListRow[] {
    return this.listToClose ? [this.listToClose] : [];
  }

  ngOnInit(): void {
    if (!this.idFromUrl || !this.closeRequest || !this.listToClose) {
      void this.router.navigate(['/applications-list']);
      return;
    }

    if (this.closeRequest?.id !== this.idFromUrl) {
      this.goBack();
    }
  }

  onConfirm(): void {
    this.closeList();
  }

  goBack(): void {
    void this.router.navigate(['/applications-list', this.idFromUrl], {
      state: { row: this.listToClose },
      fragment: 'list-details',
    });
  }

  private closeList(): void {
    const req = this.closeRequest;
    if (!req) {
      this.goBack();
      return;
    }

    this.appListsApi
      .updateApplicationList(
        { listId: req.id, applicationListUpdateDto: req.payload },
        'response',
        false,
        {
          context: new HttpContext().set(IF_MATCH, req.etag ?? null),
        },
      )
      .subscribe({
        next: () => {
          void this.router.navigate(['/applications-list'], {
            queryParams: { isCloseSuccess: true },
          });
        },
        error: (err: unknown) => {
          const httpErr = err instanceof HttpErrorResponse ? err : undefined;
          const code = httpErr?.status;
          const errorPayload =
            httpErr &&
            typeof httpErr.error === 'object' &&
            httpErr.error !== null
              ? (httpErr.error as CloseErrorNavigationState)
              : undefined;

          void this.router.navigate(['/applications-list', req.id], {
            queryParams: {
              close: 'error',
              code: code ?? 500,
            },
            state: {
              row: this.listToClose,
              closeError: errorPayload,
            },
            fragment: 'list-details',
          });
        },
      });
  }
}
