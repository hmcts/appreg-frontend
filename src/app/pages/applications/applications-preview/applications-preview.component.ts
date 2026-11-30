import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';

import { APPLICATIONS_PREVIEW_STORAGE } from '@constants/applications/applications.constants';
import { APPLICATIONS_LIST_ERROR_MESSAGES } from '@constants/applications-list/applications-list.constants';
import {
  ApplicationListsApi,
  BulkGetApplicationListEntriesRequestDto,
} from '@openapi';
import { PdfService } from '@services/pdf.service';

@Component({
  selector: 'app-applications-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="govuk-body" role="status" [hidden]="!status()">{{ status() }}</p>
    <div #preview></div>
  `,
})
export class ApplicationsPreview {
  protected readonly status = signal('Loading preview…');
  private readonly preview =
    viewChild.required<ElementRef<HTMLElement>>('preview');
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApplicationListsApi);
  private readonly pdf = inject(PdfService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.route.queryParamMap
        .pipe(
          switchMap((params) => {
            const container = this.preview().nativeElement;
            container.replaceChildren();
            this.status.set('Loading preview…');

            const selection = this.getStoredSelection(params.get('requestId'));

            if (!selection) {
              this.status.set(
                'Selection unavailable. Reopen the preview from Applications.',
              );
              return EMPTY;
            }

            const selectedIds = new Set(selection.entryIds);
            return this.api
              .printApplicationLists(
                { bulkGetApplicationListEntriesRequestDto: selection },
                undefined,
                undefined,
                { transferCache: false },
              )
              .pipe(
                tap((dtos) => {
                  const printable = dtos
                    .map((dto) => ({
                      ...dto,
                      entries: dto.entries.filter((entry) =>
                        selectedIds.has(entry.id),
                      ),
                    }))
                    .filter((dto) => dto.entries.length > 0);

                  if (!printable.length) {
                    this.status.set(
                      APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint,
                    );
                    return;
                  }
                  this.pdf.previewContinuousApplicationLists(
                    printable,
                    false,
                    container.ownerDocument,
                    undefined,
                    container,
                  );
                  this.status.set('');
                }),
                catchError(() => {
                  this.status.set('Unable to load preview. Please try again.');
                  return EMPTY;
                }),
              );
          }),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe();
    });
  }

  // Get selected ids in session storage for use in print API call
  private getStoredSelection(
    requestId: string | null,
  ): Required<BulkGetApplicationListEntriesRequestDto> | undefined {
    if (!requestId) {
      return;
    }

    try {
      const stored: unknown = JSON.parse(
        window.sessionStorage.getItem(APPLICATIONS_PREVIEW_STORAGE) ?? 'null',
      );
      if (
        typeof stored === 'object' &&
        stored !== null &&
        'requestId' in stored &&
        stored.requestId === requestId &&
        'selection' in stored &&
        typeof stored.selection === 'object' &&
        stored.selection !== null &&
        'listIds' in stored.selection &&
        'entryIds' in stored.selection &&
        this.isIdArray(stored.selection.listIds) &&
        this.isIdArray(stored.selection.entryIds)
      ) {
        return {
          listIds: stored.selection.listIds,
          entryIds: stored.selection.entryIds,
        };
      }
    } catch {
      // Missing or inaccessible browser storage has the same recovery path.
    }
    return undefined;
  }

  private isIdArray(value: unknown): value is string[] {
    return (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every(
        (id: unknown) => typeof id === 'string' && id.trim().length > 0,
      )
    );
  }
}
