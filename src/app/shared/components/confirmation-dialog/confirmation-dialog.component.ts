import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  input,
  viewChild,
} from '@angular/core';
import { Observable } from 'rxjs';

/**
 * ConfirmationDialogComponent
 *
 * Functionality:
 * - Displays a confirmation dialog.
 * - Handles confirmation, cancellation, and dismissal.
 * - Closes on dismissal and reports the selected response.
 */
@Component({
  selector: 'app-confirmation-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <dialog
      #dialog
      [attr.aria-labelledby]="idPrefix() + '-title'"
      [attr.aria-describedby]="idPrefix() + '-description'"
      (cancel)="onCancel($event)"
      (close)="onClose()"
    >
      <div class="dialog-header">
        <button
          type="button"
          class="dialog-close"
          aria-label="Close dialog"
          (click)="dismiss()"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div class="dialog-content">
        <h2
          #initialFocus
          [id]="idPrefix() + '-title'"
          class="govuk-heading-m"
          tabindex="-1"
        >
          {{ heading() }}
        </h2>
        <p [id]="idPrefix() + '-description'" class="govuk-body">
          {{ message() }}
        </p>
        <div class="govuk-button-group">
          <button type="button" class="govuk-button" (click)="dismiss()">
            {{ cancelLabel() }}
          </button>
          <button
            type="button"
            class="govuk-button govuk-button--secondary"
            (click)="answer(true)"
          >
            {{ confirmLabel() }}
          </button>
        </div>
      </div>
    </dialog>
  `,
  styleUrl: './confirmation-dialog.component.scss',
})
export class ConfirmationDialogComponent implements OnDestroy {
  readonly idPrefix = input('leave-page');
  readonly cancelLabel = input('Stay on this page');
  readonly confirmLabel = input('Leave this page');
  readonly heading = input.required<string>();
  readonly message = input.required<string>();
  private readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly initialFocus =
    viewChild.required<ElementRef<HTMLHeadingElement>>('initialFocus');
  private resolve: ((leave: boolean) => void) | undefined;

  confirm(): Observable<boolean> {
    return new Observable<boolean>((subscriber) => {
      this.dismiss();
      const element = this.dialog().nativeElement;
      this.resolve = (leave) => {
        subscriber.next(leave);
        subscriber.complete();
      };
      element.showModal();
      // Start at the heading so users encounter the warning before its actions.
      this.initialFocus().nativeElement.focus();
      // one dialog at a time; router unsubscription also cleans up superseded navigation.
      return () => {
        this.resolve = undefined;
        element.close();
      };
    });
  }

  answer(leave: boolean): void {
    const resolve = this.resolve;
    this.resolve = undefined;
    resolve?.(leave);
  }

  dismiss(): void {
    this.answer(false);
  }

  onCancel(event: Event): void {
    event.preventDefault();
    this.dismiss();
  }

  onClose(): void {
    // A queued close event from a previous navigation must not dismiss a new dialog.
    if (!this.dialog().nativeElement.open) {
      this.dismiss();
    }
  }

  ngOnDestroy(): void {
    this.dismiss();
  }
}
