import { ApplicationCodesStateService } from '@components/reference-data/application-codes/application-codes-state.service';
import { CourtLocationsStateService } from '@components/reference-data/court-locations/court-locations-state.service';
import { ResultCodesStateService } from '@components/reference-data/result-codes/result-codes-state.service';
import { ReferenceDataSearchSnapshot } from '@components/reference-data/shared/reference-data-search-state';

type Snapshot = ReferenceDataSearchSnapshot<
  { code?: string },
  { code: string; title: string },
  { code: string; title: string }
>;
const snapshot = (): Snapshot => ({
  form: { code: 'Draft', title: '' },
  appliedFilters: { code: 'TEST' },
  rows: [{ code: 'TEST', title: 'Test result' }],
  errors: [{ text: 'Search error' }],
  fieldErrors: [{ id: 'code', text: 'Code error' }],
  hasSearched: true,
  submitted: true,
  currentPage: 1,
  totalPages: 3,
  sort: { key: 'title', direction: 'desc' },
  pending: false,
});

describe('Reference data search state', () => {
  it('copies saved state so the page cannot mutate the cached results or criteria', () => {
    const store = new ResultCodesStateService();
    const source = snapshot();
    store.save(source);
    source.form.code = 'Changed';
    source.appliedFilters.code = 'Changed';
    source.rows[0].title = 'Changed';
    source.errors[0].text = 'Changed';
    source.fieldErrors[0].text = 'Changed';
    source.sort.key = 'code';
    expect(store.read()).toEqual(snapshot());
  });

  it('returns independent copies and resets the entire snapshot', () => {
    const store = new ResultCodesStateService();
    expect(store.read()).toBeNull();
    store.save(snapshot());
    const restored = store.read()!;
    restored.form.title = 'Edited';
    restored.rows.splice(0);
    restored.currentPage = 0;
    expect(store.read()).toEqual(snapshot());
    store.reset();
    expect(store.read()).toBeNull();
  });

  it('keeps dataset caches independent when another tab is searched or cleared', () => {
    const resultCodes = new ResultCodesStateService();
    const applicationCodes = new ApplicationCodesStateService();
    const courtLocations = new CourtLocationsStateService();
    resultCodes.save(snapshot());
    expect(applicationCodes.read()).toBeNull();
    expect(courtLocations.read()).toBeNull();
    applicationCodes.reset();
    courtLocations.reset();
    expect(resultCodes.read()).toEqual(snapshot());
  });
});
