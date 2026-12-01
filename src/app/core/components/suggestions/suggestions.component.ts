import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  forwardRef,
  input,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { SuggestionsItem } from './suggestions.types';

import { trimStringToLowerCase } from '@util/string-helpers';

/**
 * SuggestionsComponent
 *
 * Functionality:
 * - Displays searchable suggestions.
 * - Supports keyboard selection and Angular forms integration.
 * - Emits searches and selections and handles keyboard navigation.
 */
@Component({
  selector: 'app-suggestions',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './suggestions.component.html',
  styleUrl: './suggestions.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { '[attr.id]': 'null' },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SuggestionsComponent),
      multi: true,
    },
  ],
})
export class SuggestionsComponent implements ControlValueAccessor {
  id = input('');
  label = input('');
  hint = input('');
  disabled = input(false);
  showError = input(false);
  errorText = input('This field is required');
  suggestions = input.required<SuggestionsItem[]>();
  showAllValues = input(false);
  freeText = input(false);
  charLimit = input(200);

  search = input('');
  searchChange = output<string>();

  selectItem = output<SuggestionsItem>();

  widthClass = input('govuk-input--width-10');
  containerWidthClass = input('govuk-grid-column-one-quarter');

  private focused = false;
  private justSelected = false;
  private allValuesVisible = false;
  private popupDismissed = false;
  activeIndex = signal(-1);
  private committedLabel: string | null = null;
  searchState = signal('');
  private readonly controlValue = signal('');
  private readonly controlDisabledState = signal(false);
  disabledState = computed(
    () => this.disabled() || this.controlDisabledState(),
  );

  private readonly syncSearchInput = effect(() => {
    if (this.freeText()) {
      return;
    }
    const next = this.search();
    this.searchState.set(next);
    const trimmed = next.trim();

    // If parent sets a value programmatically (e.g. hydrate), treat it as committed
    // so we don't show "No results found" when suggestions is empty.
    if (!this.focused && trimmed) {
      this.committedLabel = next;
      this.justSelected = true;
      return;
    }

    // If search cleared externally, clear committed state
    if (!trimmed) {
      this.committedLabel = null;
      this.justSelected = false;
    }
  });

  private readonly syncControlValueDisplay = effect(() => {
    const value = this.controlValue();

    if (this.freeText() || !value || this.focused) {
      return;
    }

    if (this.hasQuery && !this.isCommittedText) {
      return;
    }

    const label = this.suggestions().find(
      (item) => item.value === value,
    )?.label;

    if (!label && this.hasQuery) {
      return;
    }

    const displayValue = label ?? value;

    this.searchState.set(displayValue);
    this.committedLabel = displayValue;
    this.justSelected = true;
  });

  private readonly resetActiveOption = effect(() => {
    this.searchState();
    this.suggestions();
    this.activeIndex.set(-1);
  });

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(next: string | null = ''): void {
    const resolved = next ?? '';
    this.controlValue.set(resolved);

    if (this.freeText() || !resolved) {
      this.searchState.set(resolved);
      this.committedLabel = resolved || null;
      this.justSelected = !!resolved;
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.controlDisabledState.set(isDisabled);
  }

  onInput(v: string): void {
    this.searchState.set(v);
    this.searchChange.emit(v);
    this.allValuesVisible = this.showAllValues();
    this.popupDismissed = false;
    this.activeIndex.set(-1);

    this.justSelected = false;
    if (!this.hasQuery || !this.isCommittedText) {
      this.committedLabel = null;
    }

    if (this.freeText()) {
      this.setValueInternal(v);
    } else if (!v.trim()) {
      this.setValueInternal('');
    }
  }

  onNativeInput(event: Event): void {
    this.onInput((event.target as HTMLInputElement).value ?? '');
  }

  onFocus(): void {
    this.focused = true;
    this.allValuesVisible = this.showAllValues();
    this.popupDismissed = false;
  }

  onClick(): void {
    this.allValuesVisible = this.showAllValues();
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.disabledState()) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        this.handleArrowKey(1);
        event.preventDefault();
        break;
      case 'ArrowUp':
        this.handleArrowKey(-1);
        event.preventDefault();
        break;
      case 'Enter':
        if (!event.isComposing) {
          this.selectOnEnter(event);
        }
        break;
      case 'Escape':
        this.closePopup();
        event.preventDefault();
        break;
    }
  }

  private handleArrowKey(direction: 1 | -1): void {
    this.popupDismissed = false;
    if (!this.open) {
      this.allValuesVisible = this.showAllValues();
    }
    this.moveActiveOption(direction);
  }

  private selectOnEnter(event: KeyboardEvent): void {
    if (!this.open) {
      return;
    }
    const options = this.visibleSuggestions;
    const activeIndex = this.activeIndex();

    if (activeIndex >= 0) {
      const activeItem = options[activeIndex];
      if (activeItem) {
        event.preventDefault();
        this.choose(activeItem);
      }
      return;
    }

    if (this.freeText()) {
      return;
    }

    if (options.length === 1) {
      event.preventDefault();
      this.choose(options[0]);
    }

    if (options.length > 1) {
      event.preventDefault();
    }
  }

  onBlur(event?: FocusEvent): void {
    setTimeout(() => {
      const nextFocusedElement = event?.relatedTarget as Node | null;
      const autocomplete = (event?.target as HTMLElement | null)?.parentElement;

      if (!nextFocusedElement || !autocomplete?.contains(nextFocusedElement)) {
        this.focused = false;
        this.closePopup();
      }
      this.onTouched();
    }, 0);
  }

  onFocusOut(event: FocusEvent): void {
    const nextFocusedElement = event.relatedTarget as Node | null;
    const autocomplete = event.currentTarget as HTMLElement;

    // Close only when leaving the whole autocomplete.
    if (!nextFocusedElement || !autocomplete.contains(nextFocusedElement)) {
      this.focused = false;
      this.closePopup();
    }
  }

  private moveActiveOption(direction: 1 | -1): void {
    this.focused = true;
    const count = this.visibleSuggestions.length;
    if (count === 0) {
      this.activeIndex.set(-1);
      return;
    }
    const current = this.activeIndex();
    let next = current + direction;
    if (current < 0) {
      next = direction === 1 ? 0 : count - 1;
    }
    if (next < 0 || next >= count) {
      return;
    }
    this.activeIndex.set(next);
    const optionId = this.optionId(next);
    setTimeout(() => {
      if (typeof document !== 'undefined') {
        document
          .getElementById(optionId)
          ?.scrollIntoView?.({ block: 'nearest' });
      }
    });
  }

  optionId(index: number): string {
    return `${this.listboxId}-option-${index}`;
  }

  onOptionMouseDown(event: MouseEvent): void {
    event.preventDefault();
  }

  labelFor(item: SuggestionsItem): string {
    return item.label;
  }

  private valueFor(item: SuggestionsItem): string {
    return item.value;
  }

  choose(item: SuggestionsItem, e?: Event): void {
    e?.preventDefault();

    // still emit the object if parent wants it
    this.selectItem.emit(item);

    const label = this.labelFor(item);
    const val = this.valueFor(item);

    if (this.showAllValues()) {
      this.searchState.set('');
      this.searchChange.emit('');
      this.committedLabel = null;
    } else {
      // update UI text
      this.searchState.set(label);
      this.committedLabel = label;
    }

    this.allValuesVisible = false;
    this.activeIndex.set(-1);
    this.justSelected = true;

    // update CVA/form value
    this.setValueInternal(val);

    // mark touched on selection
    this.onTouched();
  }

  private setValueInternal(v: string): void {
    this.controlValue.set(v);
    this.onChange(v);
  }

  private closePopup(): void {
    // Escape dismisses suggestions without moving focus away from the input.
    this.popupDismissed = true;
    this.allValuesVisible = false;
    this.activeIndex.set(-1);
  }

  get statusId(): string {
    return `${this.id()}-status`;
  }

  get listboxId(): string {
    return `${this.id()}-listbox`;
  }

  get popupVisible(): boolean {
    return !this.popupDismissed && (this.open || this.noResultsVisible);
  }

  get noResultsVisible(): boolean {
    return (
      this.focused &&
      !this.popupDismissed &&
      this.hasQuery &&
      (this.visibleSuggestions.length ?? 0) === 0 &&
      !this.isCommittedText &&
      !this.justSelected &&
      !this.disabledState()
    );
  }

  get open(): boolean {
    const canShowAllValues =
      this.showAllValues() && this.focused && this.allValuesVisible;

    return (
      !this.disabledState() &&
      !this.popupDismissed &&
      (this.hasQuery || canShowAllValues) &&
      !this.isCommittedText &&
      this.visibleSuggestions.length > 0
    );
  }

  get hasQuery(): boolean {
    return !!this.searchState().trim();
  }

  get isCommittedText(): boolean {
    return (
      !!this.committedLabel &&
      trimStringToLowerCase(this.searchState()) ===
        trimStringToLowerCase(this.committedLabel)
    );
  }

  private readonly visibleSuggestionsState = computed(() => {
    const suggestions = this.suggestions();

    if (!this.showAllValues() && !this.freeText()) {
      return suggestions;
    }

    const query = trimStringToLowerCase(this.searchState());

    if (!query) {
      return suggestions;
    }

    return suggestions.filter((item) =>
      trimStringToLowerCase(this.labelFor(item)).includes(query),
    );
  });

  get visibleSuggestions(): SuggestionsItem[] {
    return this.visibleSuggestionsState();
  }
}
