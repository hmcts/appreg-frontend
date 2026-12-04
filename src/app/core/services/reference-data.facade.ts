/**
 * GET ALL request for CJA and Court locations used in place-fields.base.ts
 */

import { isPlatformBrowser } from '@angular/common';
import {
  EnvironmentInjector,
  Injectable,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, Observable } from 'rxjs';
import { expand, map, reduce } from 'rxjs/operators';

import {
  ApplicationCodeGetSummaryDto,
  ApplicationCodesApi,
  CourtLocationGetSummaryDto,
  CourtLocationsApi,
  CriminalJusticeAreaGetDto,
  CriminalJusticeAreasApi,
  StandardApplicantGetSummaryDto,
  StandardApplicantsApi,
} from '@openapi';
import { createSignalState, setupLoadEffect } from '@util/signal-state-helpers';
import { getStandardApplicantName } from '@util/standard-applicant-helpers';

export type ApplicationCodeReference = Pick<
  ApplicationCodeGetSummaryDto,
  'applicationCode' | 'title'
>;

type StandardApplicantReference = Pick<
  StandardApplicantGetSummaryDto,
  'code' | 'name'
>;

interface ReferenceDataState {
  cja: CriminalJusticeAreaGetDto[];
  courtLocations: CourtLocationGetSummaryDto[];
  applicationCodes: ApplicationCodeReference[];
  standardApplicants: StandardApplicantReference[];
  cjaLoading: boolean;
  courtsLoading: boolean;
  courtsLoaded: boolean;
  appCodeLoading: boolean;
  cjaLoadError: boolean;
  courtsLoadError: boolean;
  appCodeLoadError: boolean;
  standardApplicantLoadError: boolean;
}

const initialReferenceDataState: ReferenceDataState = {
  cja: [],
  courtLocations: [],
  applicationCodes: [],
  standardApplicants: [],
  cjaLoading: false,
  courtsLoading: false,
  courtsLoaded: false,
  appCodeLoading: false,
  cjaLoadError: false,
  courtsLoadError: false,
  appCodeLoadError: false,
  standardApplicantLoadError: false,
};

@Injectable({ providedIn: 'root' })
export class ReferenceDataFacade {
  // API
  private readonly cjaApi = inject(CriminalJusticeAreasApi);
  private readonly courtApi = inject(CourtLocationsApi);
  private readonly appcodeApi = inject(ApplicationCodesApi);
  private readonly saApi = inject(StandardApplicantsApi);

  private readonly envInjector = inject(EnvironmentInjector);
  private readonly pageSize = 100;

  // Signal state
  private readonly signalState = createSignalState<ReferenceDataState>(
    initialReferenceDataState,
  );
  private readonly state = this.signalState.state;

  // for Applications page only
  readonly hasLoadError = computed(
    () =>
      this.state().cjaLoadError ||
      this.state().courtsLoadError ||
      this.state().appCodeLoadError,
  );

  readonly hasPlaceLoadError = computed(
    () => this.state().cjaLoadError || this.state().courtsLoadError,
  );

  readonly cja = computed(() => this.state().cja);
  readonly courtLocations = computed(() => this.state().courtLocations);
  readonly courtLocationsLoaded = computed(() => this.state().courtsLoaded);
  readonly applicationCodes = computed(() => this.state().applicationCodes);
  readonly standardApplicants = computed(() => this.state().standardApplicants);
  readonly hasStandardApplicantLoadError = computed(
    () => this.state().standardApplicantLoadError,
  );
  readonly cja$: Observable<CriminalJusticeAreaGetDto[]> = toObservable(
    this.cja,
    { injector: this.envInjector },
  );
  readonly courtLocations$: Observable<CourtLocationGetSummaryDto[]> =
    toObservable(this.courtLocations, { injector: this.envInjector });

  // Request signals
  private readonly loadCjaRequest = signal<boolean | null>(true);
  private readonly loadCourtsRequest = signal<boolean | null>(true);
  private readonly loadApplicationCodesRequest = signal<boolean | null>(true);
  private readonly loadStandardApplicantsRequest = signal<boolean | null>(true);

  private readonly platformId = inject(PLATFORM_ID);

  constructor() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.setupEffects();

    // Trigger initial loads
    this.signalState.patch({
      cjaLoading: true,
      courtsLoading: true,
      courtsLoaded: false,
      appCodeLoading: true,
    });
    this.loadCjaRequest.set(true);
    this.loadCourtsRequest.set(true);
    this.loadStandardApplicantsRequest.set(true);
    this.loadApplicationCodesRequest.set(true);
  }

  // Manual refresh
  refresh(): void {
    this.signalState.patch({
      cjaLoading: true,
      courtsLoading: true,
      courtsLoaded: false,
      appCodeLoading: true,
      cjaLoadError: false,
      courtsLoadError: false,
      appCodeLoadError: false,
      standardApplicantLoadError: false,
    });
    this.loadCjaRequest.set(true);
    this.loadCourtsRequest.set(true);
    this.loadApplicationCodesRequest.set(true);
    this.loadStandardApplicantsRequest.set(true);
  }

  /**
   * Connects request signals to the reference-data API loads.
   * Each load clears its request signal on success or failure.
   */
  private setupEffects(): void {
    setupLoadEffect(
      {
        request: () => this.loadCjaRequest(),
        load: () => this.loadAllCja(),
        onSuccess: (items) => {
          this.signalState.patch({
            cja: items,
            cjaLoading: false,
            cjaLoadError: false,
          });
          this.loadCjaRequest.set(null);
        },
        onError: () => {
          this.signalState.patch({
            cja: [],
            cjaLoading: false,
            cjaLoadError: true,
          });
          this.loadCjaRequest.set(null);
        },
      },
      this.envInjector,
    );

    setupLoadEffect(
      {
        request: () => this.loadCourtsRequest(),
        load: () => this.loadAllCourts(),
        onSuccess: (items) => {
          this.signalState.patch({
            courtLocations: items,
            courtsLoading: false,
            courtsLoaded: true,
            courtsLoadError: false,
          });
          this.loadCourtsRequest.set(null);
        },
        onError: () => {
          this.signalState.patch({
            courtLocations: [],
            courtsLoading: false,
            courtsLoaded: false,
            courtsLoadError: true,
          });
          this.loadCourtsRequest.set(null);
        },
      },
      this.envInjector,
    );

    setupLoadEffect(
      {
        request: () => this.loadApplicationCodesRequest(),
        load: () => this.loadAllApplicationCodes(),
        onSuccess: (items) => {
          this.signalState.patch({
            applicationCodes: items,
            appCodeLoading: false,
            appCodeLoadError: false,
          });
          this.loadApplicationCodesRequest.set(null);
        },
        onError: () => {
          this.signalState.patch({
            applicationCodes: [],
            appCodeLoading: false,
            appCodeLoadError: true,
          });
          this.loadApplicationCodesRequest.set(null);
        },
      },
      this.envInjector,
    );

    setupLoadEffect(
      {
        request: () => this.loadStandardApplicantsRequest(),
        load: () => this.loadAllStandardApplicants(),
        onSuccess: (items) => {
          this.signalState.patch({
            standardApplicants: items,
            standardApplicantLoadError: false,
          });
          this.loadStandardApplicantsRequest.set(null);
        },
        onError: () => {
          this.signalState.patch({ standardApplicantLoadError: true });
          this.loadStandardApplicantsRequest.set(null);
        },
      },
      this.envInjector,
    );
  }

  private loadAllCja(): Observable<CriminalJusticeAreaGetDto[]> {
    const first$ = this.cjaApi.getCriminalJusticeAreas({
      pageNumber: 0,
      pageSize: this.pageSize,
    });

    return first$.pipe(
      expand((page) =>
        page.last
          ? EMPTY
          : this.cjaApi.getCriminalJusticeAreas({
              pageNumber: page.pageNumber + 1,
              pageSize: this.pageSize,
            }),
      ),
      map((page) => page.content ?? []),
      reduce(
        (all, content) => all.concat(content),
        [] as CriminalJusticeAreaGetDto[],
      ),
    );
  }

  private loadAllCourts(): Observable<CourtLocationGetSummaryDto[]> {
    const first$ = this.courtApi.getCourtLocations({
      pageNumber: 0,
      pageSize: this.pageSize,
    });

    return first$.pipe(
      expand((page) =>
        page.last
          ? EMPTY
          : this.courtApi.getCourtLocations({
              pageNumber: page.pageNumber + 1,
              pageSize: this.pageSize,
            }),
      ),
      map((page) => page.content ?? []),
      reduce(
        (all, content) => all.concat(content),
        [] as CourtLocationGetSummaryDto[],
      ),
    );
  }

  private loadAllApplicationCodes(): Observable<ApplicationCodeReference[]> {
    const first$ = this.appcodeApi.getApplicationCodes({
      pageNumber: 0,
      pageSize: this.pageSize,
    });

    return first$.pipe(
      expand((page) =>
        page.last
          ? EMPTY
          : this.appcodeApi.getApplicationCodes({
              pageNumber: page.pageNumber + 1,
              pageSize: this.pageSize,
            }),
      ),
      map((page) =>
        page.content.map(({ applicationCode, title }) => ({
          applicationCode,
          title,
        })),
      ),
      reduce((all, content) => all.concat(content)),
    );
  }

  private loadAllStandardApplicants(): Observable<
    StandardApplicantReference[]
  > {
    const first$ = this.saApi.getStandardApplicants({
      pageNumber: 0,
      pageSize: this.pageSize,
    });

    return first$.pipe(
      expand((page, index) => {
        // The standard applicant response can omit the last-page flag.
        const pageNumber = index + 1;
        const last =
          page.last ??
          pageNumber >=
            (page.totalPages ?? Math.ceil(page.totalElements / page.pageSize));
        return last
          ? EMPTY
          : this.saApi.getStandardApplicants({
              pageNumber,
              pageSize: this.pageSize,
            });
      }),
      map((page) =>
        page.content.map((applicant) => ({
          code: applicant.code,
          name: getStandardApplicantName(applicant),
        })),
      ),
      reduce((all, content) => all.concat(content)),
    );
  }
}
