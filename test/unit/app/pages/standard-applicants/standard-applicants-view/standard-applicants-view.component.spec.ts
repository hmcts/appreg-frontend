import { PLATFORM_ID } from '@angular/core';
import {
  ComponentFixture,
  ComponentFixtureAutoDetect,
  TestBed,
} from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of, throwError } from 'rxjs';

import { ReferenceDataComponent } from '@components/reference-data/reference-data.component';
import { StandardApplicantsViewComponent } from '@components/standard-applicants/standard-applicants-view/standard-applicants-view.component';
import {
  Applicant,
  StandardApplicantGetDetailDto,
  StandardApplicantsApi,
} from '@openapi';

describe('StandardApplicantsViewComponent', () => {
  let component!: StandardApplicantsViewComponent;
  let fixture!: ComponentFixture<StandardApplicantsViewComponent>;

  const getStandardApplicantByIdMock = jest.fn();

  const apiStub: Pick<StandardApplicantsApi, 'getStandardApplicantById'> = {
    getStandardApplicantById: getStandardApplicantByIdMock,
  };

  const routeStub: Partial<ActivatedRoute> = {
    paramMap: of(convertToParamMap({ id: '17' })),
  };

  const createComponent = async (
    response: StandardApplicantGetDetailDto & { applicant?: Applicant },
    platformId: 'browser' | 'server' = 'browser',
  ): Promise<void> => {
    getStandardApplicantByIdMock.mockReset().mockReturnValue(of(response));

    await TestBed.configureTestingModule({
      imports: [StandardApplicantsViewComponent],
      providers: [
        provideRouter([]),
        { provide: StandardApplicantsApi, useValue: apiStub },
        { provide: ActivatedRoute, useValue: routeStub },
        { provide: PLATFORM_ID, useValue: platformId },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StandardApplicantsViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('displays the new flat response without a nested applicant', async () => {
    await createComponent({
      code: 'SA01',
      name: 'Reference organisation',
      startDate: '2026-01-01',
      endDate: null,
    });

    expect(component.summaryListValues()).toEqual({
      standardApplicantName: 'Reference organisation',
      useFrom: '1 Jan 2026',
      useTo: '—',
    });
  });

  function configureReferenceDataRoutes(): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: ComponentFixtureAutoDetect, useValue: true },
        provideRouter([
          {
            path: 'reference-data',
            component: ReferenceDataComponent,
            children: [
              {
                path: 'standard-applicants/:id',
                component: StandardApplicantsViewComponent,
              },
            ],
          },
        ]),
        { provide: StandardApplicantsApi, useValue: apiStub },
      ],
    });
  }

  it('renders details after a delayed API response under the reference data shell', async () => {
    const response = new Subject<StandardApplicantGetDetailDto>();
    getStandardApplicantByIdMock.mockReset().mockReturnValue(response);
    configureReferenceDataRoutes();
    const harness = await RouterTestingHarness.create(
      '/reference-data/standard-applicants/17',
    );
    await harness.fixture.whenStable();
    const shell = harness.routeNativeElement as HTMLElement;
    const values = () =>
      Array.from(shell.querySelectorAll('dd'), (value) =>
        value.textContent?.trim(),
      );
    expect(values()).toEqual(['', '', '', '']);

    response.next({
      code: 'SA01',
      name: 'Reference organisation',
      startDate: '2026-01-01',
      endDate: null,
    });
    response.complete();
    await harness.fixture.whenStable();

    expect(values()).toEqual([
      'SA01',
      'Reference organisation',
      '1 Jan 2026',
      '—',
    ]);
  });

  it('loads each version by ID when two details links have the same code', async () => {
    getStandardApplicantByIdMock
      .mockReset()
      .mockReturnValueOnce(
        of({
          code: 'SA01',
          name: 'Earlier applicant',
          startDate: '2020-01-01',
        }),
      )
      .mockReturnValueOnce(
        of({ code: 'SA01', name: 'Latest applicant', startDate: '2026-01-01' }),
      );
    configureReferenceDataRoutes();
    const harness = await RouterTestingHarness.create(
      '/reference-data/standard-applicants/17',
    );
    const shell = harness.routeNativeElement as HTMLElement;

    expect(shell.textContent).toContain('Earlier applicant');
    expect(shell.textContent).toContain('1 Jan 2020');
    await harness.navigateByUrl('/reference-data/standard-applicants/18');
    expect(shell.textContent).toContain('Latest applicant');
    expect(shell.textContent).toContain('1 Jan 2026');
    expect(
      getStandardApplicantByIdMock.mock.calls.map(([params]) => params),
    ).toEqual([{ id: 17 }, { id: 18 }]);
  });

  it('returns to search when the selected ID cannot be loaded', async () => {
    getStandardApplicantByIdMock
      .mockReset()
      .mockReturnValue(
        throwError(() => ({ detail: 'Applicant version was not found' })),
      );
    configureReferenceDataRoutes();
    const navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    await RouterTestingHarness.create('/reference-data/standard-applicants/99');

    expect(navigate).toHaveBeenCalledWith(
      ['/reference-data/standard-applicants'],
      {
        queryParams: { applicantDetailFailedToLoad: 'error' },
        state: { loadError: 'Applicant version was not found' },
      },
    );
  });

  it('returns a code-only link to search without requesting details', async () => {
    getStandardApplicantByIdMock.mockReset();
    configureReferenceDataRoutes();
    const navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    await RouterTestingHarness.create(
      '/reference-data/standard-applicants/SA01',
    );

    expect(navigate).toHaveBeenCalledWith(
      ['/reference-data/standard-applicants'],
      expect.objectContaining({
        queryParams: { applicantDetailFailedToLoad: 'error' },
      }),
    );
    expect(getStandardApplicantByIdMock).not.toHaveBeenCalled();
  });

  it('links back to the reference-data search page', async () => {
    await createComponent({
      code: 'TEST',
      name: 'Reference organisation',
      startDate: '2026-01-01',
      endDate: null,
    });
    expect(
      fixture.nativeElement.querySelector(
        'a[href="/reference-data/standard-applicants"]',
      ),
    ).not.toBeNull();
  });

  it('does not request standard-applicant detail during SSR', async () => {
    await createComponent(
      {
        code: 'SA01',
        name: 'Reference organisation',
        startDate: '2026-01-01',
        endDate: null,
      },
      'server',
    );

    expect(getStandardApplicantByIdMock).not.toHaveBeenCalled();
    expect(component.summaryListValues()).toEqual({});
  });

  it('supports the legacy organisation name without exposing its address', async () => {
    await createComponent({
      code: 'SA01',
      applicant: {
        organisation: {
          name: 'Legacy organisation',
          contactDetails: { addressLine1: 'Synthetic address' },
        },
      },
      startDate: '2026-01-01',
      endDate: null,
    });

    expect(component.summaryListValues().standardApplicantName).toBe(
      'Legacy organisation',
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'Synthetic address',
    );
  });

  it('should create', async () => {
    await createComponent({
      code: 'SA01',
      name: 'Applicant Org',
      applicant: {
        organisation: {
          name: 'Applicant Org',
          contactDetails: {
            addressLine1: '1 Test Street',
            addressLine2: null,
            addressLine3: null,
            addressLine4: null,
            addressLine5: null,
            postcode: 'M1 1AA',
            phone: null,
            mobile: null,
            email: null,
          },
        },
      },
      startDate: '2026-01-01',
      endDate: null,
    });

    expect(component).toBeTruthy();
  });

  it('displays only the allowed fields despite populated organisation contact details', async () => {
    await createComponent({
      code: 'SA01',
      name: 'Applicant Org',
      applicant: {
        organisation: {
          name: 'Applicant Org',
          contactDetails: {
            addressLine1: '1 Test Street',
            addressLine2: 'Suite 2',
            addressLine3: 'Manchester',
            addressLine4: null,
            addressLine5: null,
            postcode: 'M1 1AA',
            phone: '0161 000 0000',
            mobile: null,
            email: 'org@example.test',
          },
        },
      },
      startDate: '2026-01-01',
      endDate: null,
    });

    expect(component.summaryListValues()).toEqual({
      standardApplicantName: 'Applicant Org',
      useFrom: '1 Jan 2026',
      useTo: '—',
    });
  });

  it('does not append a personal title or expose personal contact details', async () => {
    await createComponent({
      code: 'SA02',
      name: 'Alex Taylor',
      applicant: {
        person: {
          name: {
            title: 'Mr',
            firstName: 'Alex',
            lastName: 'Taylor',
          },
          contactDetails: {
            addressLine1: '2 Test Street',
            addressLine2: null,
            addressLine3: 'Leeds',
            addressLine4: null,
            addressLine5: null,
            postcode: 'LS1 1AA',
            phone: '0113 000 0000',
            mobile: '07700 900000',
            email: 'alex@example.test',
          },
        },
      },
      startDate: '2026-02-03',
      endDate: '2026-12-31',
    });

    expect(component.summaryListValues()).toEqual({
      standardApplicantName: 'Alex Taylor',
      useFrom: '3 Feb 2026',
      useTo: '31 Dec 2026',
    });
    const element: HTMLElement = fixture.nativeElement;
    expect(
      Array.from(element.querySelectorAll('dt'), (dt) =>
        dt.textContent?.trim(),
      ),
    ).toEqual(['Code', 'Standard applicant name', 'Use from', 'Use to']);
    expect(element.textContent).not.toContain('2 Test Street');
    expect(element.textContent).not.toContain('alex@example.test');
    expect(element.textContent).not.toContain('Mr');
  });
});
