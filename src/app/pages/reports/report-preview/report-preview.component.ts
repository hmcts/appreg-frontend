import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, catchError, combineLatest, map, switchMap, take } from 'rxjs';

import { parseReportCsv } from './parse-report-csv';

import { PaginationComponent } from '@components/pagination/pagination.component';
import { reportOptions } from '@constants/reports/report-selector.constant';
import { DateTimePipe } from '@core/pipes/dateTime.pipe';
import { JobType, RecentReport, ReportsApi } from '@openapi';
import { getHttpStatus } from '@util/http-error-to-text';
import { saveCsv as saveCsvFile } from '@util/save-csv';

@Component({
  selector: 'app-report-preview',
  standalone: true,
  imports: [DateTimePipe, PaginationComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="govuk-heading-l">Report preview</h1>

    @if (report(); as selected) {
      <h2 class="govuk-heading-m">{{ reportLabel(selected) }}</h2>
      <p class="govuk-body">
        Completed {{ selected.completedAt | dateTime: 'mediumDateTime' }}
        UK time
      </p>
    }

    @if (status()) {
      <p class="govuk-body" role="status">{{ status() }}</p>
    }

    @if (columns().length) {
      <div
        class="app-table-scroll"
        role="region"
        aria-label="Report contents"
        tabindex="0"
      >
        <table class="govuk-table">
          <caption class="govuk-table__caption govuk-visually-hidden">
            Report contents
          </caption>
          <thead class="govuk-table__head">
            <tr class="govuk-table__row">
              @for (column of columns(); track $index) {
                <th scope="col" class="govuk-table__header">
                  {{ column }}
                </th>
              }
            </tr>
          </thead>
          <tbody class="govuk-table__body">
            @for (row of visibleRows(); track $index) {
              <tr class="govuk-table__row">
                @for (column of columns(); track $index) {
                  <td
                    class="govuk-table__cell app-report-preview__cell"
                    [attr.data-label]="column"
                  >
                    {{ row[$index] ?? '' }}
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (rows().length === 0) {
        <p class="govuk-body">This report has no data rows.</p>
      } @else {
        <p class="govuk-body">
          Page {{ page() + 1 }} of {{ totalPages() }} ({{ rows().length }}
          report rows)
        </p>
      }

      @if (totalPages() > 1) {
        <app-pagination
          [currentPage]="page()"
          [totalPages]="totalPages()"
          (pageChange)="page.set($event)"
        />
      }
    }

    <div class="govuk-button-group govuk-!-margin-top-6">
      @if (report()) {
        <button
          type="button"
          class="govuk-button"
          [disabled]="downloading()"
          (click)="download()"
        >
          {{ downloading() ? 'Downloading…' : 'Download CSV' }}
        </button>
      }

      <button
        type="button"
        class="govuk-button govuk-button--secondary"
        (click)="close()"
      >
        Close preview
      </button>
    </div>
    <p class="govuk-body" role="status" aria-live="polite">
      {{ downloadFeedback() }}
    </p>
  `,
  styles: `
    .app-report-preview__cell {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
  `,
})
export class ReportPreview {
  protected readonly report = signal<RecentReport | null>(null);
  protected readonly columns = signal<string[]>([]);
  protected readonly rows = signal<string[][]>([]);
  protected readonly status = signal('Loading report preview…');
  protected readonly page = signal(0);
  protected readonly pageSize = 50;
  protected readonly downloading = signal(false);
  protected readonly downloadFeedback = signal<string | null>(null);

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.rows().length / this.pageSize)),
  );
  protected readonly visibleRows = computed(() =>
    this.rows().slice(
      this.page() * this.pageSize,
      (this.page() + 1) * this.pageSize,
    ),
  );

  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly reportsApi = inject(ReportsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  constructor() {
    afterNextRender(() => {
      combineLatest([this.route.paramMap, this.route.queryParamMap])
        .pipe(
          switchMap(([params, queryParams]) => {
            const jobId = params.get('jobId');
            const type = queryParams.get('type') as JobType | null;
            const completedAt = queryParams.get('completedAt');

            this.report.set(null);
            this.columns.set([]);
            this.rows.set([]);
            this.page.set(0);
            this.status.set('Loading report preview…');

            if (!jobId) {
              this.status.set('No report was specified.');
              return EMPTY;
            }

            if (
              !type ||
              !Object.values(JobType).includes(type) ||
              type === JobType.BULK_UPLOAD_ENTRIES ||
              !completedAt ||
              !Number.isFinite(Date.parse(completedAt))
            ) {
              this.status.set(
                'Report details are missing. Return to Recent reports and open the preview again.',
              );
              return EMPTY;
            }

            const report: RecentReport = {
              id: jobId,
              type,
              completedAt,
            };

            return this.http
              .get(`/reports/jobs/${encodeURIComponent(jobId)}/preview`, {
                headers: { Accept: 'text/csv' },
                responseType: 'text',
                transferCache: false,
              })
              .pipe(
                map((csv) => ({ report, table: parseReportCsv(csv) })),
                catchError(() => {
                  this.status.set('Unable to load report preview. Try again.');
                  return EMPTY;
                }),
              );
          }),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe(({ report, table }) => {
          if (!table.columns.length) {
            this.status.set('This report is no longer available to preview.');
            return;
          }

          this.report.set(report);
          this.columns.set(table.columns);
          this.rows.set(table.rows);
          this.status.set('');
        });
    });
  }

  protected reportLabel(report: RecentReport): string {
    const reportId = report.type
      .toLowerCase()
      .replace(/_report$/, '')
      .replaceAll('_', '-');

    return (
      reportOptions.find((option) => option.id === reportId)?.label ?? 'Report'
    );
  }

  protected download(): void {
    const selected = this.report();
    if (!selected || this.downloading()) {
      return;
    }

    this.downloading.set(true);
    this.downloadFeedback.set(null);

    this.reportsApi
      .downloadReport({ jobId: selected.id }, 'response', false, {
        httpHeaderAccept: 'text/csv',
        transferCache: false,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.downloading.set(false);

          if (
            !response.body ||
            !saveCsvFile(
              response,
              `${selected.type.toLowerCase()}-${selected.id}.csv`,
              this.document,
              this.platformId,
            )
          ) {
            this.downloadFeedback.set(
              'No CSV was returned. Try downloading again.',
            );
            return;
          }
          this.downloadFeedback.set('Report downloaded.');
        },
        error: (error) => {
          this.downloading.set(false);
          const status = getHttpStatus(error);
          this.downloadFeedback.set(
            status === 400 || status === 404 || status === 409 || status === 410
              ? 'This report is no longer available to download.'
              : status === 403
                ? 'You do not have permission to download this report.'
                : 'The report could not be downloaded. Try again.',
          );
        },
      });
  }

  protected close(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.document.defaultView?.close();
    }
  }
}
