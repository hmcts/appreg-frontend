import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ApplicationsPreview } from '@components/applications/applications-preview/applications-preview.component';
import { APPLICATIONS_PREVIEW_STORAGE } from '@constants/applications/applications.constants';
import { ApplicationListsApi } from '@openapi';
import { PdfService } from '@services/pdf.service';

describe('ApplicationsPreview', () => {
  let fixture: ComponentFixture<ApplicationsPreview>;
  const api = { printApplicationLists: jest.fn() };
  const pdf = { previewContinuousApplicationLists: jest.fn() };

  function create(): void {
    TestBed.configureTestingModule({
      imports: [ApplicationsPreview],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: of(convertToParamMap({ requestId })) },
        },
        { provide: ApplicationListsApi, useValue: api },
        { provide: PdfService, useValue: pdf },
      ],
    });
    fixture = TestBed.createComponent(ApplicationsPreview);
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }

  beforeEach(() => {
    api.printApplicationLists.mockReset();
    pdf.previewContinuousApplicationLists.mockClear();
  });

  const requestId = 'preview-request';
  const selection = { listIds: ['list-a', 'list-b'], entryIds: ['a', 'b'] };
  const a = { id: 'a' };
  const b = { id: 'b' };
  const unselected = { id: 'other' };

  function storeSelection(id = requestId): void {
    window.sessionStorage.setItem(
      APPLICATIONS_PREVIEW_STORAGE,
      JSON.stringify({ requestId: id, selection }),
    );
  }

  afterEach(() =>
    window.sessionStorage.removeItem(APPLICATIONS_PREVIEW_STORAGE),
  );

  it('loads only selected entries from the grouped report and restores the selection on refresh', () => {
    storeSelection();
    api.printApplicationLists.mockReturnValue(
      of([
        { courtName: 'Court A', entries: [a, unselected] },
        { courtName: 'Court B', entries: [b] },
        { courtName: 'Court C', entries: [unselected] },
      ]),
    );
    create();
    expect(api.printApplicationLists).toHaveBeenCalledWith(
      { bulkGetApplicationListEntriesRequestDto: selection },
      undefined,
      undefined,
      { transferCache: false },
    );
    expect(pdf.previewContinuousApplicationLists).toHaveBeenCalledWith(
      [
        { courtName: 'Court A', entries: [a] },
        { courtName: 'Court B', entries: [b] },
      ],
      false,
      document,
      undefined,
      expect.any(HTMLElement),
    );

    fixture.destroy();
    fixture = TestBed.createComponent(ApplicationsPreview);
    fixture.detectChanges();
    TestBed.tick();
    expect(api.printApplicationLists).toHaveBeenCalledTimes(2);
    expect(api.printApplicationLists.mock.calls[1]).toEqual(
      api.printApplicationLists.mock.calls[0],
    );
  });

  it('shows the empty message if no selected entries are returned', () => {
    storeSelection();
    api.printApplicationLists.mockReturnValue(of([{ entries: [unselected] }]));
    create();
    expect(fixture.nativeElement.textContent).toContain(
      'No entries available to print',
    );
    expect(pdf.previewContinuousApplicationLists).not.toHaveBeenCalled();
  });

  it('does not load an earlier popup selection', () => {
    storeSelection('earlier-request');
    create();
    expect(fixture.nativeElement.textContent).toContain(
      'Selection unavailable. Reopen the preview from Applications.',
    );
    expect(api.printApplicationLists).not.toHaveBeenCalled();
  });

  it('shows an error when loading the selected report fails', () => {
    storeSelection();
    api.printApplicationLists.mockReturnValue(
      throwError(() => new Error('Print API unavailable')),
    );
    create();
    expect(fixture.nativeElement.textContent).toContain(
      'Unable to load preview.',
    );
    expect(pdf.previewContinuousApplicationLists).not.toHaveBeenCalled();
  });
});
