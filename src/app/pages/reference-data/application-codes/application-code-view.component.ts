import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Subscription, combineLatest } from 'rxjs';

import { BreadcrumbsComponent } from '@components/breadcrumbs/breadcrumbs.component';
import { ErrorSummaryComponent } from '@components/error-summary/error-summary.component';
import { ApplicationCodeGetDetailDto, ApplicationCodesApi } from '@openapi';
import { wordingFromDetail } from '@util/application-code-helpers';
import { getProblemText } from '@util/http-error-to-text';
import { formatDate } from '@util/standard-applicant-helpers';

@Component({
  selector: 'app-application-code-view',
  standalone: true,
  imports: [BreadcrumbsComponent, ErrorSummaryComponent],
  templateUrl: './application-code-view.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationCodeViewComponent {
  private readonly api = inject(ApplicationCodesApi);
  private readonly route = inject(ActivatedRoute);
  private request?: Subscription;
  private id = 0;
  readonly date = signal('');
  readonly detail = signal<ApplicationCodeGetDetailDto | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);
  readonly canRetry = signal(false);
  readonly formatDate = formatDate;
  readonly fields = computed(() => {
    const data = this.detail();
    return data
      ? [
          { label: 'Code', value: data.applicationCode },
          { label: 'Title', value: data.title },
          { label: 'Wording', value: wordingFromDetail(data) || '—' },
          { label: 'Use from', value: formatDate(data.startDate) },
          { label: 'Use to', value: formatDate(data.endDate) },
          { label: 'Fee due', value: data.isFeeDue ? 'Yes' : 'No' },
          {
            label: 'Respondent required',
            value: data.requiresRespondent ? 'Yes' : 'No',
          },
          {
            label: 'Multiple respondents allowed',
            value: data.bulkRespondentAllowed ? 'Yes' : 'No',
          },
        ]
      : [];
  });
  readonly hasAssociatedFee = computed(() => this.detail()?.isFeeDue === true);
  readonly fees = computed(() => {
    const data = this.detail();
    return data
      ? [
          {
            label: 'Standard fee',
            reference: data.feeReference,
            description: data.feeDescription,
            amount: this.formatAmount(data.feeAmount?.value),
          },
          {
            label: 'Offsite fee',
            reference: data.offsiteFeeReference,
            description: data.offsiteFeeDescription,
            amount: this.formatAmount(data.offsiteFeeAmount?.value),
          },
        ]
      : [];
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
      return;
    }
    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed())
      .subscribe(([params, query]) => {
        this.request?.unsubscribe();
        this.detail.set(null);
        this.loading.set(false);
        this.canRetry.set(false);
        const rawId = params.get('id') ?? '';
        const date =
          query.get('date') ??
          new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Europe/London',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(new Date());
        this.id = Number(rawId);
        if (
          !/^\d+$/.test(rawId) ||
          !Number.isSafeInteger(this.id) ||
          this.id <= 0 ||
          !this.validDate(date)
        ) {
          this.error.set(
            'The application code link is invalid. Return to Application codes and search again.',
          );
          return;
        }
        this.date.set(date);
        this.load();
      });
  }

  load(): void {
    this.request?.unsubscribe();
    this.error.set('');
    this.detail.set(null);
    this.loading.set(true);
    this.canRetry.set(true);
    this.request = this.api
      .getApplicationCodeById(
        { id: this.id, date: this.date() },
        'body',
        false,
        { transferCache: false },
      )
      .subscribe({
        next: (detail) => {
          this.detail.set(detail);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(getProblemText(error));
          this.loading.set(false);
        },
      });
  }

  private validDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    const parsed = new Date(`${value}T00:00:00Z`);
    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }

  private formatAmount(pence: number | undefined): string {
    return pence === undefined || pence === null
      ? 'Not available'
      : new Intl.NumberFormat('en-GB', {
          style: 'currency',
          currency: 'GBP',
        }).format(pence / 100);
  }
}
