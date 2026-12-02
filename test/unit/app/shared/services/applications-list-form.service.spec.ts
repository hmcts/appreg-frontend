import { ApplicationsListFormService } from '@services/applications-list/applications-list-form.service';

describe('ApplicationsListFormService', () => {
  let service: ApplicationsListFormService;

  beforeEach(() => {
    service = new ApplicationsListFormService();
  });

  it('builds search form with expected defaults', () => {
    const form = service.createSearchForm();

    expect(form.updateOn).toBe('change');
    expect(form.controls.date.value).toBeNull();
    expect(form.controls.time.value).toBeNull();
    expect(form.controls.description.value).toBe('');
    expect(form.controls.status.value).toBeNull();
    expect(form.controls.court.value).toBe('');
    expect(form.controls.location.value).toBe('');
    expect(form.controls.cja.value).toBe('');
    expect(form.controls.hasEntries?.value).toBeNull();
  });

  it.each([false, true])(
    'requires a search field when hasEntries is %s',
    (hasEntries) => {
      const form = service.createSearchForm();

      form.controls.hasEntries?.setValue(hasEntries);

      expect(form.hasError('atLeastOneRequired')).toBe(true);

      form.controls.court.setValue('Court A');

      expect(form.valid).toBe(true);
    },
  );

  it.each([
    [null, null, null, false, false],
    ['2026-01-10', null, null, false, true],
    [null, '2026-01-10', '2026-01-01', true, false],
  ])(
    'enforces date modes for %s / %s / %s',
    (date, dateFrom, dateTo, singleDisabled, rangeDisabled) => {
      const form = service.createSearchForm(true);
      form.patchValue({ date, dateFrom, dateTo });
      service.updateSearchDates(form);
      expect(form.controls.date.disabled).toBe(singleDisabled);
      expect(form.controls.dateFrom?.disabled).toBe(rangeDisabled);
      expect(form.controls.dateTo?.disabled).toBe(rangeDisabled);
    },
  );

  it('requires both range dates and re-enables all fields after clearing', () => {
    const form = service.createSearchForm(true);
    form.controls.dateFrom?.setValue('2026-01-10');
    service.updateSearchDates(form);
    expect(form.controls.dateTo?.hasError('required')).toBe(true);
    form.controls.dateTo?.setValue('2026-01-01');
    service.updateSearchDates(form);
    expect(form.valid).toBe(true);
    form.reset();
    service.updateSearchDates(form);
    expect(
      Object.values(form.controls).every((control) => control.enabled),
    ).toBe(true);
    expect(form.controls.dateTo?.hasError('required')).toBe(false);
  });

  it.each(['date', 'dateFrom', 'dateTo'] as const)(
    'reserves the date mode for a partially entered %s',
    (field) => {
      const form = service.createSearchForm(true);
      form.controls[field]?.setErrors({ dateInvalid: true });
      service.updateSearchDates(form);
      expect(
        field === 'date'
          ? form.controls.dateFrom?.disabled
          : form.controls.date.disabled,
      ).toBe(true);
    },
  );

  it('builds create form with submit updateOn and default status', () => {
    const form = service.createCreateForm();

    expect(form.updateOn).toBe('submit');
    expect(form.controls.status.value).toBe('open');
    expect(form.controls.date.updateOn).toBe('submit');
    expect(form.controls.time.updateOn).toBe('submit');
    expect(form.controls.description.updateOn).toBe('submit');
    expect(form.controls.court.updateOn).toBe('change');
    expect(form.controls.location.updateOn).toBe('change');
    expect(form.controls.cja.updateOn).toBe('change');
  });
});
