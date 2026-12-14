import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { BreadcrumbsComponent } from '@components/breadcrumbs/breadcrumbs.component';
import { ErrorSummaryComponent } from '@components/error-summary/error-summary.component';
import {
  ResultCodeGetDetailDto,
  ResultCodesApi,
  TemplateDetail,
} from '@openapi';
import { getProblemText } from '@util/http-error-to-text';
import { formatDate } from '@util/standard-applicant-helpers';

interface ResultCodeDetails {
  id?: number;
  code?: string;
  title?: string;
  wording?: string;
  startDate?: string;
  endDate?: string | null;
}

/**
 * View result codes
 * Main Component for page /reference-data/result-codes/:id
 *
 * Functionality:
 * ngOnInit():
 * - GET request to retrieve the selected result code by ID
 * - Maps the response into summary list values for display
 * - Redirects back to the reference data (result codes sub tab) search page if loading fails
 */
@Component({
  imports: [BreadcrumbsComponent, ErrorSummaryComponent],
  selector: 'app-result-codes-view',
  styleUrl: './result-codes-view.component.scss',
  templateUrl: './result-codes-view.component.html',
})
export class ResultCodesViewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly resultsApi = inject(ResultCodesApi);

  summaryListValues = signal<ResultCodeDetails>({});
  readonly error = signal('');

  /**
   * Get ID from param map, check if ID is defined and is an integer before attempting a request.
   * Failures will navigate back to /reference-data/result-code
   */
  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? undefined;

    if (!id || Number.isNaN(id)) {
      this.error.set(
        'The result code link is invalid. Return to Result codes and search again.',
      );
      return;
    }

    this.resultsApi.getResultCodeById({ id: Number(id) }).subscribe({
      next: (response) => {
        this.mapResponseToSignal(response);
      },
      error: (err: unknown) => this.error.set(getProblemText(err)),
    });
  }

  /**
   * Takes response and formats into existing signal for display
   * @param response
   */
  private mapResponseToSignal(response: ResultCodeGetDetailDto): void {
    if (!response) {
      return;
    }

    this.summaryListValues.set({
      id: response.id,
      code: response.resultCode,
      title: response.title,
      wording: this.formatWording(response.wording),
      startDate: formatDate(response.startDate),
      endDate: formatDate(response.endDate),
    });
  }

  /**
   * @param wording
   * @returns wording string
   */
  private formatWording(wording: TemplateDetail): string {
    return (wording?.template ?? '')
      .replaceAll(String.raw`\{\{`, '{{')
      .replaceAll(String.raw`\}\}`, '}}')
      .replace(/\{\{[ \t]{0,50}[^{}\r\n]{1,256}[ \t]{0,50}\}\}/g, '*');
  }
}
