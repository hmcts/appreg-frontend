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
 * PrivateProsecutorsIndexSectionComponent
 *
 * Functionality:
 * - Displays private prosecutors index form fields.
 * - Shows validation errors for index details.
 * - Uses the parent form, suggestions, and external errors in the shared report form.
 */
@Component({
  selector: 'app-private-prosecutors-index-section',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TextInputComponent,
    ReportsSharedFormComponent,
    SuggestionsComponent,
  ],
  templateUrl: './private-prosecutors-index-section.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivateProsecutorsIndexSectionComponent {
  /** Parent passes the nested reactive form group for this section */
  readonly group = input.required<FormGroup>();

  suggestions = input.required<SuggestionsFacade>();
  submitted = input(false);
  readonly errorMap = input.required<ErrorMessageMap>();
  readonly externalErrors = input<readonly ErrorItem[]>([]);

  private readonly referenceData = inject(ReferenceDataFacade);
  private readonly standardApplicantNameControl = computed<AbstractControl<
    string | null
  > | null>(() => this.group().get('standardApplicantName'));

  protected readonly standardApplicantNameSearch = signal('');
  protected readonly standardApplicantNameSuggestions = computed(() => {
    const query = trimStringToLowerCase(this.standardApplicantNameSearch());
    if (!query) {
      return [];
    }

    return toStandardApplicantSuggestions(
      this.referenceData.standardApplicants().map(({ name }) => name),
    ).filter(({ label }) => trimStringToLowerCase(label).includes(query));
  });

  private readonly syncSearchFromForm = effect((onCleanup) => {
    const control = this.standardApplicantNameControl();
    this.standardApplicantNameSearch.set(control?.value ?? '');
    const subscription = control?.valueChanges.subscribe((value) => {
      this.standardApplicantNameSearch.set(value ?? '');
    });
    onCleanup(() => subscription?.unsubscribe());
  });

  protected onStandardApplicantNameSearchChange(value: string): void {
    const control = this.standardApplicantNameControl();
    control?.markAsDirty();
    control?.setValue(value);
  }
}
