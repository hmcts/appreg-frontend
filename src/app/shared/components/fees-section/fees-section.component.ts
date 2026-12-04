import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';

import { SuggestionsFacade } from '@components/applications-list-form/facade/applications-list-form.facade';
import type { ErrorItem } from '@components/error-summary/error-summary.component';
import { ReportsSharedFormComponent } from '@components/reports-shared-form/reports-shared-form.component';
import { SuggestionsComponent } from '@components/suggestions/suggestions.component';
import { toStandardApplicantSuggestions } from '@components/suggestions/suggestions.types';
import { TextInputComponent } from '@components/text-input/text-input.component';
import { ReferenceDataFacade } from '@services/reference-data.facade';
import type { ErrorMessageMap } from '@util/error-summary';
import { trimStringToLowerCase } from '@util/string-helpers';

/**
 * FeesSectionComponent
 *
 * Functionality:
 * - Displays fee form fields.
 * - Shows validation errors for fee details.
 * - Uses the parent form and external errors for fee fields.
 */
@Component({
  selector: 'app-fees-section',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TextInputComponent,
    ReportsSharedFormComponent,
    SuggestionsComponent,
  ],
  templateUrl: './fees-section.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeesSectionComponent {
  /** Parent passes the nested form group for the Fees section */
  readonly group = input.required<FormGroup>();

  suggestions = input.required<SuggestionsFacade>();
  submitted = input(false);
  readonly errorMap = input.required<ErrorMessageMap>();
  readonly externalErrors = input<readonly ErrorItem[]>([]);

  private readonly referenceData = inject(ReferenceDataFacade);
  private readonly standardApplicantCodeControl = computed<AbstractControl<
    string | null
  > | null>(() => this.group().get('standardApplicantCode'));

  protected readonly standardApplicantCodeSearch = signal('');
  protected readonly standardApplicantCodeSuggestions = computed(() => {
    const query = trimStringToLowerCase(this.standardApplicantCodeSearch());
    if (!query) {
      return [];
    }

    return toStandardApplicantSuggestions(
      this.referenceData.standardApplicants().map(({ code }) => code),
    ).filter(({ label }) => trimStringToLowerCase(label).includes(query));
  });

  private readonly syncSearchFromForm = effect((onCleanup) => {
    const control = this.standardApplicantCodeControl();
    this.standardApplicantCodeSearch.set(control?.value ?? '');
    const subscription = control?.valueChanges.subscribe((value) => {
      this.standardApplicantCodeSearch.set(value ?? '');
    });
    onCleanup(() => subscription?.unsubscribe());
  });

  protected onStandardApplicantCodeSearchChange(value: string): void {
    const control = this.standardApplicantCodeControl();
    control?.markAsDirty();
    control?.setValue(value);
  }
}
