import { WritableSignal } from '@angular/core';
import { FormControl } from '@angular/forms';

import {
  ApplicationCodeSuggestionItem,
  ApplicationCodeTitleSuggestionItem,
  SuggestionsItem,
  isAppcodeSuggestionItem,
  toAppcodeSuggestionsItem,
  toApplicationCodeSuggestionItem,
} from '@components/suggestions/suggestions.types';
import {
  ApplicationCodeReference,
  ReferenceDataFacade,
} from '@core/services/reference-data.facade';
import { trimStringToLowerCase } from '@util/string-helpers';

export function filterAppTitles(
  value: string,
  facade: ReferenceDataFacade,
): ApplicationCodeTitleSuggestionItem[] {
  return filterApplicationCodes(value, facade, 'title').map(
    toAppcodeSuggestionsItem,
  );
}

export function filterApplicationCodeSuggestions(
  value: string,
  facade: ReferenceDataFacade,
): ApplicationCodeSuggestionItem[] {
  return filterApplicationCodes(value, facade, 'applicationCode').map(
    toApplicationCodeSuggestionItem,
  );
}

function filterApplicationCodes(
  value: string,
  facade: ReferenceDataFacade,
  valueField: 'applicationCode' | 'title',
): ApplicationCodeReference[] {
  const filterFor = trimStringToLowerCase(value);

  if (!filterFor) {
    return [];
  }

  const matches = new Map<string, ApplicationCodeReference>();
  for (const reference of facade.applicationCodes()) {
    const key = reference[valueField];
    const matchesTitle = trimStringToLowerCase(reference.title).includes(
      filterFor,
    );
    const matchesCode =
      valueField === 'applicationCode' &&
      trimStringToLowerCase(key).includes(filterFor);
    if ((matchesTitle || matchesCode) && !matches.has(key)) {
      matches.set(key, reference);
      if (matches.size === 20) {
        break;
      }
    }
  }
  return [...matches.values()];
}

export function titleInputChange(
  value: string,
  control: FormControl<string | null>,
  searchValue: WritableSignal<string>,
): void {
  searchValue.set(value);
  control.setValue(value);
}

export function TitleSelected(
  item: SuggestionsItem,
  searchValue: WritableSignal<string>,
  control: FormControl<string | null>,
): void {
  if (isAppcodeSuggestionItem(item)) {
    searchValue.set(item.title);
    control.setValue(item.title);
  }
}
