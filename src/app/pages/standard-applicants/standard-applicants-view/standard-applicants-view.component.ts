import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, switchMap } from 'rxjs';

import { BreadcrumbsComponent } from '@components/breadcrumbs/breadcrumbs.component';
import {
  Applicant,
  StandardApplicantGetDetailDto,
  StandardApplicantsApi,
} from '@openapi';
import { getProblemText } from '@util/http-error-to-text';
import { formatDate } from '@util/standard-applicant-helpers';
import { returnOrgName } from '@util/string-helpers';

interface StandardApplicantSummaryListValues {
  standardApplicantName?: string | null;
  useFrom?: string;
  useTo?: string | null;
}

/**
 * View Standard Applicant
 * Main Component for page /reference-data/standard-applicants/:id
 *
 * Functionality:
 * ngOnInit():
 * - GET request to retrieve the selected Standard Applicant
 * - Maps the response into summary list values for display
 * - Redirects back to the Standard Applicants search page if loading fails
 */
@Component({
  selector: 'app-standard-applicants-view',
  standalone: true,
  imports: [BreadcrumbsComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './standard-applicants-view.component.html',
})
export class StandardApplicantsViewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly saApi = inject(StandardApplicantsApi);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  code = signal('');
  readonly summaryListValues = signal<StandardApplicantSummaryListValues>({});

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.route.paramMap
      .pipe(
        switchMap((params) => {
          this.code.set('');
          this.summaryListValues.set({});

          const rawId = params.get('id') ?? '';
          const id = Number(rawId);

          // Test ID validity
          if (!/^\d+$/.test(rawId) || !Number.isSafeInteger(id) || id <= 0) {
            this.returnToSearch(
              'The standard applicant link is invalid. Search again to open their details.',
            );
            return EMPTY;
          }

          return this.saApi.getStandardApplicantById({ id });
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          if (!response) {
            this.returnToSearch('The standard applicant could not be found.');
            return;
          }

          this.code.set(response.code);
          this.summaryListValues.set(this.mapResponseToSummaryList(response));
        },
        error: (err: unknown) => this.returnToSearch(getProblemText(err)),
      });
  }

  private returnToSearch(loadError: string): void {
    void this.router.navigate(['/reference-data/standard-applicants'], {
      queryParams: { applicantDetailFailedToLoad: 'error' },
      state: { loadError },
    });
  }

  private mapResponseToSummaryList(
    // Accept the legacy payload during FE-first deployment.
    data: StandardApplicantGetDetailDto & { applicant?: Applicant },
  ): StandardApplicantSummaryListValues {
    return {
      standardApplicantName: data.name ?? returnOrgName(data.applicant) ?? '—',
      useFrom: formatDate(data.startDate),
      useTo: formatDate(data.endDate),
    };
  }
}
