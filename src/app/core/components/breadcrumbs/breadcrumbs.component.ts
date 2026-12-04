import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';

export interface BreadcrumbItem {
  label: string;
  link: string;
  /** Let the owning view handle a breadcrumb within the current route. */
  action?: boolean;
}

/**
 * BreadcrumbsComponent
 *
 * Functionality:
 * - Displays breadcrumb navigation from supplied items.
 * - Renders route links, or emits selection for navigation within the current view.
 */
@Component({
  selector: 'app-breadcrumbs',
  standalone: true,
  templateUrl: './breadcrumbs.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink],
})
export class BreadcrumbsComponent {
  items = input<BreadcrumbItem[]>([]);
  readonly itemSelect = output<BreadcrumbItem>();

  onActionClick(event: MouseEvent, item: BreadcrumbItem): void {
    if (
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    this.itemSelect.emit(item);
  }
}
