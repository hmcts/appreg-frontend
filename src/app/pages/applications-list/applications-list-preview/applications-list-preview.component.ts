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
import {
  EMPTY,
  catchError,
  combineLatest,
  forkJoin,
  of,
  switchMap,
} from 'rxjs';

import {
  APPLICATIONS_LIST_ERROR_MESSAGES,
  APPLICATIONS_LIST_PREVIEW_STORAGE,
} from '@constants/applications-list/applications-list.constants';
import { ApplicationListStatus, ApplicationListsApi } from '@openapi';
import { PdfService } from '@services/pdf.service';

@Component({
  selector: 'app-applications-list-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="govuk-body" role="status" [hidden]="!status()">{{ status() }}</p>
    <div #preview></div>
  `,
})
export class ApplicationsListPreview {
  protected readonly status = signal('Loading preview…');
  private readonly preview =
    viewChild.required<ElementRef<HTMLElement>>('preview');
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApplicationListsApi);
  private readonly pdf = inject(PdfService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // Authenticated data is fetched only in the browser, including on refresh.
    afterNextRender(() => {
      combineLatest([this.route.paramMap, this.route.queryParamMap])
        .pipe(
          switchMap(([params, query]) => {
            const container = this.preview().nativeElement;
            container.replaceChildren();
            this.status.set('Loading preview…');
            const listId = params.get('id');

            if (!listId) {
              this.status.set('No application list specified.');
              return EMPTY;
            }

            const selectedPreview = query.has('requestId');
            const entryIds = selectedPreview
              ? this.getStoredEntryIds(listId, query.get('requestId'))
              : undefined;

            if (selectedPreview && !entryIds) {
              this.status.set(
                'Selection unavailable. Reopen the preview from the application list.',
              );
              return EMPTY;
            }

            return forkJoin({
              list: this.api.getApplicationList({ listId }, 'body', false, {
                transferCache: false,
              }),
              dtos: this.api.printApplicationLists(
                {
                  bulkGetApplicationListEntriesRequestDto: {
                    listIds: [listId],
                    ...(entryIds && { entryIds }),
                  },
                },
                undefined,
                undefined,
                { transferCache: false },
              ),
              entryIds: of(entryIds),
            }).pipe(
              catchError(() => {
                this.status.set('Unable to load preview. Please try again.');
                return EMPTY;
              }),
            );
          }),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe(({ list, dtos, entryIds }) => {
          const selected = entryIds && new Set(entryIds);
          const printable = selected
            ? dtos
                .map((dto) => ({
                  ...dto,
                  entries: dto.entries.filter((entry) =>
                    selected.has(entry.id),
                  ),
                }))
                .filter((dto) => dto.entries.length > 0)
            : dtos;
          const container = this.preview().nativeElement;
          const document = container.ownerDocument;
          document.title = `Application List - ${list.description?.trim() || 'Preview print cont'}`;

          if (!printable.some((dto) => dto.entries.length)) {
            this.status.set(APPLICATIONS_LIST_ERROR_MESSAGES.noEntriesToPrint);
            return;
          }

          this.pdf.previewContinuousApplicationLists(
            printable,
            list.status !== ApplicationListStatus.OPEN,
            document,
            list.description,
            container,
          );
          this.status.set('');
        });
    });
  }

  private getStoredEntryIds(
    listId: string,
    requestId: string | null,
  ): string[] | undefined {
    if (!requestId) {
      return;
    }

    try {
      const stored: unknown = JSON.parse(
        window.sessionStorage.getItem(APPLICATIONS_LIST_PREVIEW_STORAGE) ??
          'null',
      );

      if (
        typeof stored === 'object' &&
        stored !== null &&
        'requestId' in stored &&
        stored.requestId === requestId &&
        'listId' in stored &&
        stored.listId === listId &&
        'entryIds' in stored &&
        Array.isArray(stored.entryIds) &&
        stored.entryIds.length > 0 &&
        stored.entryIds.every(
          (id: unknown) => typeof id === 'string' && id.trim().length > 0,
        )
      ) {
        return stored.entryIds as string[];
      }
    } catch {
      // Unavailable or malformed storage follows the same recovery path.
    }
    return undefined;
  }
}
