import { FormControl, FormGroup, Validators } from '@angular/forms';

import { ErrorItem } from '@components/error-summary/error-summary.component';
import { ErrorMessageMap, buildFormErrorSummary } from '@util/error-summary';

export function ukToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function createReferenceDateControl(): FormControl<string | null> {
  return new FormControl<string | null>(ukToday(), (control) =>
    Validators.required(control),
  );
}

export function buildReferenceDateSearchErrors(
  form: FormGroup,
  messages: ErrorMessageMap,
): ErrorItem[] {
  const errors = buildFormErrorSummary(
    form,
    {
      ...messages,
      date: {
        required: 'Enter day, month and year',
        dateInvalid: 'Enter a valid date',
      },
    },
    { hrefs: { date: '#active-on-day' } },
  );

  const dateError = errors.find((error) => error.id === 'date');
  const dateErrorText: unknown = form.get('date')?.errors?.['dateErrorText'];

  if (dateError && typeof dateErrorText === 'string') {
    dateError.text = dateErrorText;
  }

  return errors;
}
