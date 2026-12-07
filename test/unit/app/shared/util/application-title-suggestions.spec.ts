import { signal } from '@angular/core';
import { FormControl } from '@angular/forms';

import {
  SuggestionsItem,
  toAppcodeSuggestionsItem,
} from '@components/suggestions/suggestions.types';
import {
  ApplicationCodeReference,
  ReferenceDataFacade,
} from '@core/services/reference-data.facade';
import {
  TitleSelected,
  filterAppTitles,
  titleInputChange,
} from '@util/application-title-suggestions';

describe('application-title-suggestions', () => {
  const applicationCodes = jest.fn<ApplicationCodeReference[], []>();
  const privateProsecution = {
    applicationCode: 'APP-1',
    title: 'Private Prosecution',
  };
  const facade = {
    applicationCodes,
  } as unknown as ReferenceDataFacade;

  beforeEach(() => {
    applicationCodes.mockReset();
  });

  describe('filterAppTitles', () => {
    it('returns no suggestions for a blank query without reading reference data', () => {
      expect(filterAppTitles('  ', facade)).toEqual([]);
      expect(applicationCodes).not.toHaveBeenCalled();
    });

    it('matches without case sensitivity, removes duplicates, preserves order, and limits results to 20', () => {
      const otherApplications = Array.from({ length: 21 }, (_, index) => ({
        applicationCode: `EX-${index}`,
        title: `Private application ${index}`,
      }));
      applicationCodes.mockReturnValue([
        privateProsecution,
        { applicationCode: 'APP-2', title: 'Other title' },
        { applicationCode: 'APP-3', title: privateProsecution.title },
        ...otherApplications,
      ]);

      const suggestions = filterAppTitles('  PRIVATE  ', facade);

      expect(suggestions).toHaveLength(20);
      expect(suggestions[0]).toEqual(
        toAppcodeSuggestionsItem(privateProsecution),
      );
      expect(suggestions[1]).toEqual(
        toAppcodeSuggestionsItem(otherApplications[0]),
      );
      expect(suggestions[19]).toEqual(
        toAppcodeSuggestionsItem(otherApplications[18]),
      );
      expect(applicationCodes).toHaveBeenCalledTimes(1);
    });

    it('returns no suggestions when no titles match', () => {
      applicationCodes.mockReturnValue([privateProsecution]);

      expect(filterAppTitles('appeal', facade)).toEqual([]);
    });
  });

  describe('titleInputChange', () => {
    it('updates both the search signal and title control with free text', () => {
      const searchValue = signal('Old query');
      const control = new FormControl<string | null>('Old title');

      titleInputChange('New title', control, searchValue);

      expect(searchValue()).toBe('New title');
      expect(control.value).toBe('New title');
    });

    it('clears both values when the input is cleared', () => {
      const searchValue = signal('Old query');
      const control = new FormControl<string | null>('Old title');

      titleInputChange('', control, searchValue);

      expect(searchValue()).toBe('');
      expect(control.value).toBe('');
    });
  });

  describe('TitleSelected', () => {
    it('copies the selected application title with its original casing', () => {
      const searchValue = signal('private');
      const control = new FormControl<string | null>('private');

      TitleSelected(
        toAppcodeSuggestionsItem(privateProsecution),
        searchValue,
        control,
      );

      expect(searchValue()).toBe('Private Prosecution');
      expect(control.value).toBe('Private Prosecution');
    });

    it('ignores suggestions of another kind', () => {
      const searchValue = signal('private');
      const control = new FormControl<string | null>('private');
      const otherItem = {
        kind: 'court',
        label: 'Other court',
        value: 'OTHER',
      } as SuggestionsItem;

      TitleSelected(otherItem, searchValue, control);

      expect(searchValue()).toBe('private');
      expect(control.value).toBe('private');
    });
  });
});
