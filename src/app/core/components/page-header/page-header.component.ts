import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';

type ButtonVariant = 'primary' | 'secondary' | 'warning';
export type PageHeaderAction = {
  label: string;
  routerLink?: string | string[]; // e.g. ['create'] or '/path'
  href?: string;
  internal?: boolean;
  startIcon?: boolean; // GOV.UK “start” arrow
  variant?: ButtonVariant; // maps to govuk-button modifiers
  disabled?: boolean;
  id?: string;
  queryParams?: Params;
  state?: Record<string, unknown>;
  // Handles a button action or intercepts activation of an href.
  onClick?: (this: void, ev: Event) => void;
};

/**
 * PageHeaderComponent
 *
 * Functionality:
 * - Displays a page header and actions.
 * - Applies header styles based on action type and size.
 * - Supports actions with secondary or warning presentation.
 */
@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './page-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeaderComponent {
  title = input.required<string>();
  actions = input<PageHeaderAction[]>([]);
  headingTag = input<'h1' | 'h2' | 'h3' | 'h4'>('h1');

  /** GOV.UK heading size: xl | l | m | s */
  size = input<'xl' | 'l' | 'm' | 's'>('xl');

  get headingClass(): string {
    switch (this.size()) {
      case 'l':
        return 'govuk-heading-l';
      case 'm':
        return 'govuk-heading-m';
      case 's':
        return 'govuk-heading-s';
      default:
        return 'govuk-heading-xl';
    }
  }

  // class helpers for variants
  isSecondary(a: PageHeaderAction): boolean {
    return a.variant === 'secondary';
  }
  isWarning(a: PageHeaderAction): boolean {
    return a.variant === 'warning';
  }
}
