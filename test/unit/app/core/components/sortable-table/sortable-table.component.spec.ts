import { Component, PLATFORM_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import {
  SortableTableComponent,
  TableColumn,
} from '@components/sortable-table/sortable-table.component';

type Row = Record<string, unknown>;

type MojInstance = { init: jest.Mock<void, []>; destroy: jest.Mock<void, []> };

const makeInstance = (): MojInstance => ({
  init: jest.fn(),
  destroy: jest.fn(),
});

const SortableTableMock: jest.Mock<MojInstance, [HTMLElement]> = jest.fn(
  (_el: HTMLElement) => {
    void _el;
    return makeInstance();
  },
);

jest.mock('@ministryofjustice/frontend', () => ({
  SortableTable: SortableTableMock,
  default: { SortableTable: SortableTableMock },
}));

@Component({
  standalone: true,
  imports: [SortableTableComponent],
  template: `
    <app-sortable-table [columns]="columns" [data]="data">
      <caption class="govuk-table__caption">
        Projected caption
      </caption>
      <div tableActions>
        <button type="button" (click)="actionCount = actionCount + 1">
          Actions
        </button>
      </div>
    </app-sortable-table>
  `,
})
class HostWithProjectedCaptionComponent {
  actionCount = 0;
  columns: TableColumn[] = [{ header: 'Name', field: 'name' }];
  data: Row[] = [{ name: 'Everest' }];
}

@Component({
  standalone: true,
  imports: [SortableTableComponent],
  template: `
    <ng-template #customCell let-row let-column="column">
      <ul class="custom-cell">
        <li>{{ column.header }}: {{ row.name }}</li>
      </ul>
    </ng-template>
    <app-sortable-table
      [columns]="columns"
      [data]="data"
      clientOrServerSort="server"
      [cellTemplates]="{ name: customCell, errors: customCell }"
    >
      <ng-template #actionsTemplate let-row>
        <button type="button" (click)="selected = row.id">
          Edit {{ row.id }}
        </button>
      </ng-template>
    </app-sortable-table>
  `,
})
class HostWithCellTemplatesComponent {
  selected = '';
  columns: TableColumn[] = [
    { header: 'Name', field: 'name' },
    { header: 'Errors', field: 'errors', sortable: false },
    { header: 'Status', field: 'status' },
    { header: 'Action', field: 'actions', sortable: false },
  ];
  data = [{ id: 'record-2', name: 'Test record', status: 'Needs correction' }];
}

describe('SortableTableComponent custom cells', () => {
  it('renders templates in row headers and data cells while preserving ordinary cells and actions', async () => {
    await TestBed.configureTestingModule({
      imports: [HostWithCellTemplatesComponent],
    }).compileComponents();
    const host = TestBed.createComponent(HostWithCellTemplatesComponent);
    host.detectChanges();
    const element: HTMLElement = host.nativeElement;
    expect(
      element.querySelector('tbody th[scope="row"] .custom-cell')?.textContent,
    ).toContain('Name: Test record');
    expect(
      element.querySelector('tbody td .custom-cell')?.textContent,
    ).toContain('Errors: Test record');
    expect(element.querySelector('tbody')?.textContent).toContain(
      'Needs correction',
    );
    expect(element.querySelectorAll('thead button')).toHaveLength(2);
    element.querySelector<HTMLButtonElement>('tbody button')?.click();
    expect(host.componentInstance.selected).toBe('record-2');
  });
});

describe('SortableTableComponent', () => {
  let fixture: ComponentFixture<SortableTableComponent>;
  let comp: SortableTableComponent;

  const getSelectedIdsState = (): Set<string> =>
    (
      comp as unknown as {
        selectedIdsState: () => Set<string>;
      }
    ).selectedIdsState();

  const setInput = (name: string, value: unknown, detectChanges = true) => {
    fixture.componentRef.setInput(name, value);
    if (detectChanges) {
      fixture.detectChanges();
    }
  };

  async function create(
    platform: 'browser' | 'server' = 'browser',
    initialData: Row[] = [{ id: 'abc', name: 'Everest', elevation: 8848 }],
  ) {
    await TestBed.configureTestingModule({
      imports: [SortableTableComponent],
      providers: [{ provide: PLATFORM_ID, useValue: platform }],
    }).compileComponents();

    fixture = TestBed.createComponent(SortableTableComponent);
    comp = fixture.componentInstance;

    const columns: TableColumn[] = [
      { header: 'Name', field: 'name' },
      { header: 'Elevation', field: 'elevation', numeric: true },
      { header: 'Actions', field: 'actions', sortable: false },
    ];
    setInput('caption', 'Lists', false);
    setInput('columns', columns, false);
    setInput('data', initialData, false);
    setInput('idField', 'id', false);
    setInput('idPrefix', 'row-', false);
    fixture.detectChanges();
  }

  beforeEach(() => {
    jest.clearAllMocks();
    document.body.innerHTML = '';
  });

  it('creates with the real template', async () => {
    await create('browser');
    expect(comp).toBeTruthy();
    expect(
      fixture.debugElement.query(By.css('table.govuk-table')),
    ).toBeTruthy();
  });

  it('provides accessible text for dash placeholders in row headers and cells', async () => {
    await create('browser', [{ id: 'empty', name: '—', elevation: '—' }]);

    const row = fixture.nativeElement.querySelector(
      'tbody tr',
    ) as HTMLTableRowElement;
    for (const cell of [row.querySelector('th'), row.querySelector('td')]) {
      expect(cell?.querySelector('[aria-hidden="true"]')?.textContent).toBe(
        '—',
      );
      expect(cell?.querySelector('.govuk-visually-hidden')?.textContent).toBe(
        'Not provided',
      );
    }
    expect(row.querySelectorAll('.govuk-visually-hidden')).toHaveLength(2);
    expect(row.cells[2].textContent?.trim()).toBe('');
    expect(comp.data()[0]).toEqual({ id: 'empty', name: '—', elevation: '—' });
  });

  it('preserves populated values, including zero and text containing a dash', async () => {
    await create('browser', [
      { id: 'populated', name: 'Example — organisation', elevation: 0 },
    ]);

    const row = fixture.nativeElement.querySelector(
      'tbody tr',
    ) as HTMLTableRowElement;
    expect(row.querySelector('th')?.textContent?.trim()).toBe(
      'Example — organisation',
    );
    expect(row.querySelector('td')?.textContent?.trim()).toBe('0');
    expect(row.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(row.querySelector('.govuk-visually-hidden')).toBeNull();
  });

  it('renders no-data message and no table when data is empty', async () => {
    await create('browser', []);

    expect(fixture.debugElement.query(By.css('table.govuk-table'))).toBeNull();
    expect(fixture.debugElement.query(By.css('thead'))).toBeNull();
    expect(
      fixture.debugElement.query(By.css('.app-sortable-table__empty')),
    ).toBeTruthy();
    expect(
      fixture.debugElement.query(By.css('.app-sortable-table__empty'))
        .nativeElement.textContent,
    ).toContain('No results found.');
  });

  describe('trackRow', () => {
    it('uses provided trackBy when present', async () => {
      await create('browser');
      setInput('trackBy', (i: number, r: Record<string, unknown>) =>
        'key' in r ? r['key'] : i,
      );
      expect(comp.trackRow(2, { key: 'abc' })).toBe('abc');
    });

    it('falls back to idField when provided', async () => {
      await create('browser');
      setInput('idField', 'id');
      expect(comp.trackRow(3, { id: 99 })).toBe(99);
    });

    it('falls back to index otherwise', async () => {
      await create('browser');
      expect(comp.trackRow(5, { anything: true })).toBe(5);
    });
  });

  describe('getSortValue', () => {
    const col = (overrides: Partial<TableColumn> = {}): TableColumn => ({
      header: 'H',
      field: 'f',
      ...overrides,
    });

    it('coerces supported values', async () => {
      await create('browser');
      const d = new Date('2025-09-30T10:20:30.000Z');

      expect(comp.getSortValue({ f: 42 }, col())).toBe('42');
      expect(comp.getSortValue({ f: 'hello' }, col())).toBe('hello');
      expect(comp.getSortValue({ f: d }, col())).toBe(d.toISOString());
      expect(comp.getSortValue({ f: true }, col())).toBe('1');
      expect(comp.getSortValue({ f: false }, col())).toBe('0');
      expect(comp.getSortValue({ f: null }, col())).toBeNull();
      expect(comp.getSortValue({}, col())).toBeNull();
    });

    it('uses sortValue(row) when provided', async () => {
      await create('browser');
      const c = col({
        sortValue: (r) => r['raw'] as number | string | null | undefined,
      });
      expect(comp.getSortValue({ raw: 123 }, c)).toBe('123');
    });

    it('returns null for objects and arrays', async () => {
      await create('browser');
      expect(comp.getSortValue({ f: { a: 1 } }, col())).toBeNull();
      expect(comp.getSortValue({ f: [1, 2] }, col())).toBeNull();
    });
  });

  describe('disabledSortColumns', () => {
    it('renders disabled server-side sort columns as plain headers', async () => {
      await create('browser');
      setInput('clientOrServerSort', 'server', false);
      setInput('disabledSortColumns', ['name']);
      fixture.detectChanges();

      const nameHeader = fixture.debugElement
        .queryAll(By.css('th'))
        .find((header) => header.nativeElement.textContent.includes('Name'));

      expect(nameHeader).toBeTruthy();
      expect(nameHeader?.query(By.css('button'))).toBeNull();
      expect(nameHeader?.attributes['aria-sort']).toBeUndefined();
    });

    it('does not emit server-side sort changes for disabled sort columns', async () => {
      await create('browser');
      setInput('clientOrServerSort', 'server', false);
      setInput('disabledSortColumns', ['name']);
      const sortSpy = jest.spyOn(comp.sortChange, 'emit');

      comp.onHeaderClick(new Event('click'), {
        field: 'name',
      });

      expect(sortSpy).not.toHaveBeenCalled();
    });
  });

  describe('selection', () => {
    it('labels selection controls without redundant header text or row whitespace', async () => {
      await create('browser');
      setInput('selectable', true);

      const header = fixture.nativeElement.querySelector(
        'th.moj-multi-select__select-all',
      ) as HTMLTableCellElement;
      const selectAll = header.querySelector('label') as HTMLLabelElement;
      const rowLabel = fixture.nativeElement.querySelector(
        'label[for="row-abc"] .govuk-visually-hidden',
      ) as HTMLSpanElement;

      expect(header.hasAttribute('aria-label')).toBe(false);
      expect(header.querySelectorAll('.govuk-visually-hidden')).toHaveLength(1);
      expect(selectAll.textContent).toBe('Select all');
      expect(rowLabel.textContent).toBe('Select Everest, Row 1');
    });

    it('renders checkbox column when selectable is enabled', async () => {
      await create('browser');
      setInput('selectable', true);

      expect(
        fixture.debugElement.query(By.css('#row-select-all')),
      ).toBeTruthy();
      expect(fixture.debugElement.query(By.css('#row-abc'))).toBeTruthy();
    });

    it('toggleOne emits and updates selectedIds', async () => {
      await create('browser');
      setInput('selectable', true);

      const emitted: Set<string>[] = [];
      comp.selectedIdsChange.subscribe((s) => emitted.push(new Set(s)));
      const rowsSpy = jest.spyOn(comp.selectedRowsChange, 'emit');

      setInput('selectedIds', new Set(['x']));
      comp.toggleOne({ id: 'abc' }, true);

      expect(Array.from(getSelectedIdsState())).toEqual(['x', 'abc']);
      expect(Array.from(emitted[0])).toEqual(['x', 'abc']);
      expect(rowsSpy).toHaveBeenCalledWith([
        { id: 'abc', name: 'Everest', elevation: 8848 },
      ]);
    });

    it('listens to row checkbox change events', async () => {
      await create('browser');
      setInput('selectable', true);
      await fixture.whenStable();
      await new Promise<void>((r) => setTimeout(r, 0));

      const input = fixture.debugElement.query(By.css('#row-abc'))
        .nativeElement as HTMLInputElement;

      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));

      fixture.detectChanges();
      await fixture.whenStable();

      expect(getSelectedIdsState().has('abc')).toBe(true);
    });

    it('supports singleSelect mode', async () => {
      await create('browser');
      setInput('selectable', true);
      setInput('singleSelect', true);
      setInput('selectedIds', new Set<string>(['x']));

      const emitted: Set<string>[] = [];
      comp.selectedIdsChange.subscribe((s) => emitted.push(new Set(s)));

      comp.toggleOne({ id: 'a' }, true);
      expect(new Set(getSelectedIdsState())).toEqual(new Set(['a']));
      expect(new Set(emitted[0])).toEqual(new Set(['a']));
    });

    it('toggleSelectAllVisible selects and deselects visible ids', async () => {
      await create('browser');
      setInput('selectable', true);
      setInput('data', [{ id: 'a' }, { id: 'b' }] as Row[]);
      setInput('selectedIds', new Set<string>(['x']));

      comp.toggleSelectAllVisible(true);
      expect(new Set(getSelectedIdsState())).toEqual(new Set(['x', 'a', 'b']));

      comp.toggleSelectAllVisible(false);
      expect(new Set(getSelectedIdsState())).toEqual(new Set(['x']));
    });

    it('toggleSelectAllVisible emits external select-all without mutating ids when configured', async () => {
      await create('browser');
      setInput('selectable', true);
      setInput('selectAllScope', 'external');
      setInput('selectedIds', new Set<string>(['x']));

      const selectAllSpy = jest.spyOn(comp.selectAllChange, 'emit');
      const selectedIdsSpy = jest.spyOn(comp.selectedIdsChange, 'emit');

      comp.toggleSelectAllVisible(true);

      expect(selectAllSpy).toHaveBeenCalledWith(true);
      expect(selectedIdsSpy).not.toHaveBeenCalled();
      expect(new Set(getSelectedIdsState())).toEqual(new Set(['x']));
    });
  });

  describe('caption rendering', () => {
    it('renders the fallback caption input when no caption is projected', async () => {
      await create('browser');

      const caption = fixture.debugElement.query(By.css('caption'))
        .nativeElement as HTMLTableCaptionElement;
      expect(caption.textContent?.trim()).toBe('Lists');
    });

    it('supports projected caption content', async () => {
      await TestBed.configureTestingModule({
        imports: [HostWithProjectedCaptionComponent],
      }).compileComponents();

      const hostFixture = TestBed.createComponent(
        HostWithProjectedCaptionComponent,
      );
      hostFixture.detectChanges();

      const captions = hostFixture.debugElement.queryAll(By.css('caption'));
      expect(captions).toHaveLength(1);
      expect(captions[0].nativeElement.textContent.trim()).toBe(
        'Projected caption',
      );
      const actions = hostFixture.nativeElement.querySelector('[tableActions]');
      expect(actions).not.toBeNull();
      expect(actions.closest('table')).toBeNull();
      actions.querySelector('button').click();
      expect(hostFixture.componentInstance.actionCount).toBe(1);

      hostFixture.componentInstance.data = [];
      hostFixture.detectChanges();
      expect(
        hostFixture.nativeElement.querySelector('[tableActions]'),
      ).toBeNull();
    });
  });

  describe('ngAfterViewInit', () => {
    it('does nothing on the server', async () => {
      await create('server');
      fixture.detectChanges();
      expect(SortableTableMock).not.toHaveBeenCalled();
    });

    it('instantiates MoJ SortableTable once in the browser', async () => {
      await create('browser');
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      const tableEl = fixture.debugElement.query(By.css('table'))
        .nativeElement as HTMLTableElement;

      expect(SortableTableMock).toHaveBeenCalledTimes(1);
      expect(SortableTableMock).toHaveBeenCalledWith(tableEl);
    });

    it('does not instantiate MoJ SortableTable when there is no table rendered', async () => {
      await create('browser', []);
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      expect(fixture.debugElement.query(By.css('table'))).toBeNull();
      expect(SortableTableMock).not.toHaveBeenCalled();
    });
  });
});

@Component({
  imports: [SortableTableComponent],
  template: `<app-sortable-table [data]="[]" [columns]="[]" />
    <app-sortable-table [data]="[]" [columns]="[]" />`,
})
class EmptyTablesHost {}

describe('Multiple empty sortable tables', () => {
  it('renders each empty message without duplicate IDs', async () => {
    await TestBed.configureTestingModule({
      imports: [EmptyTablesHost],
    }).compileComponents();
    const fixture = TestBed.createComponent(EmptyTablesHost);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.app-sortable-table__empty')).toHaveLength(
      2,
    );
    const ids = Array.from(element.querySelectorAll('[id]'), (node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
