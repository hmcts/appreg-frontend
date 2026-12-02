import { Injectable } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';

import { Duration } from '@components/duration-input/duration-input.component';
import {
  ApplicationsListFormControls,
  ApplicationsListUpdateFormControls,
} from '@shared-types/applications-list/applications-list-form';
import { atLeastOneRequiredValidator } from '@validators/at-least-one-value.validator';

type BuildOptions = {
  mode: 'search' | 'create' | 'update';
  placeUpdateOnChange?: boolean;
};

@Injectable({ providedIn: 'root' })
export class ApplicationsListFormService {
  private readonly requiredRangeDate = Validators.required.bind(Validators);
  createSearchForm(
    includeDateRange = false,
  ): FormGroup<ApplicationsListFormControls> {
    return new FormGroup<ApplicationsListFormControls>(
      {
        ...this.buildControls({ mode: 'search' }),
        ...(includeDateRange
          ? {
              dateFrom: new FormControl<string | null>(null),
              dateTo: new FormControl<string | null>(null),
            }
          : {}),
      },
      {
        validators: [
          atLeastOneRequiredValidator([
            'date',
            'dateFrom',
            'dateTo',
            'time',
            'description',
            'status',
            'court',
            'location',
            'cja',
          ]),
        ],
      },
    );
  }

  updateSearchDates(form: FormGroup<ApplicationsListFormControls>): void {
    const { date, dateFrom, dateTo } = form.controls;
    if (!dateFrom || !dateTo) {
      return;
    }
    const hasInput = (control: FormControl<string | null>) =>
      !!control.value || control.hasError('dateInvalid');
    const singleDate = hasInput(date);
    const rangeDate = hasInput(dateFrom) || hasInput(dateTo);
    for (const [control, disabled] of [
      [date, !singleDate && rangeDate],
      [dateFrom, singleDate],
      [dateTo, singleDate],
    ] as const) {
      if (control.disabled !== disabled) {
        if (disabled) {
          control.disable({ emitEvent: false });
        } else {
          control.enable({ emitEvent: false });
        }
      }
    }
    for (const [control, other] of [
      [dateFrom, dateTo],
      [dateTo, dateFrom],
    ]) {
      if (hasInput(other)) {
        control.addValidators(this.requiredRangeDate);
      } else {
        control.removeValidators(this.requiredRangeDate);
      }
      control.updateValueAndValidity({ emitEvent: false });
    }
  }

  createCreateForm(): FormGroup<ApplicationsListFormControls> {
    return new FormGroup(this.buildControls({ mode: 'create' }), {
      updateOn: 'submit',
    });
  }

  createUpdateForm(): FormGroup<ApplicationsListUpdateFormControls> {
    return new FormGroup(
      {
        ...this.buildControls({ mode: 'update' }),
        duration: new FormControl<Duration | null>(null),
      },
      { updateOn: 'submit' },
    );
  }

  private buildControls(opts: BuildOptions): ApplicationsListFormControls {
    if (opts.mode === 'search') {
      // keep search loose
      const placeOpts = opts.placeUpdateOnChange
        ? { updateOn: 'change' as const }
        : undefined;

      return {
        date: new FormControl<string | null>(null),
        time: new FormControl<Duration | null>(null),
        description: new FormControl<string>('', { nonNullable: true }),
        status: new FormControl<string | null>(null),
        court: new FormControl<string>('', { nonNullable: true, ...placeOpts }),
        location: new FormControl<string>('', {
          nonNullable: true,
          ...placeOpts,
        }),
        cja: new FormControl<string>('', { nonNullable: true, ...placeOpts }),
        hasEntries: new FormControl<boolean | null>(null),
      };
    }

    // shared create/update rules
    return {
      date: new FormControl<string | null>(null, {
        validators: [(c) => Validators.required(c)],
      }),
      time: new FormControl<Duration | null>(null, {
        validators: [(c) => Validators.required(c)],
      }),
      description: new FormControl<string>('', {
        nonNullable: true,
        validators: [(c) => Validators.required(c), Validators.maxLength(200)],
      }),
      status: new FormControl<string | null>(
        opts.mode === 'create' ? 'open' : null,
        { validators: [(c) => Validators.required(c)] },
      ),
      court: new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.maxLength(50)],
        updateOn: 'change',
      }),
      location: new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.maxLength(200)],
        updateOn: 'change',
      }),
      cja: new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.maxLength(50)],
        updateOn: 'change',
      }),
    };
  }
}
