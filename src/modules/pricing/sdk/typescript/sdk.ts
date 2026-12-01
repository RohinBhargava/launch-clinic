import type {
  ForkLaunchSdkRequest,
  ForkLaunchSdkResponse,
  ForkLaunchErrorResponses,
  ForkLaunchHeaders,
} from '@forklaunch/universal-sdk';

export type EndpointFailure = {
  error: string
};

export type Estimate = {
  lines: Array<EstimateLine>;
  totalCents: number
};

export type EstimateLine = {
  cents: number;
  label: string
};

export type EstimateLinesItem = EstimateLine;

export type EstimateRequest = {
  durationMinutes: number;
  insured: boolean;
  visitType: string
};

export type FeeSchedule = {
  fees: Array<FeeScheduleEntry>
};

export type FeeScheduleEntry = {
  baseCents: number;
  insuredDiscountPercent: number;
  perQuarterHourCents: number;
  visitType: string
};

export type FeeScheduleFeesItem = FeeScheduleEntry;

export type HealthResponse = {
  feeCount: number;
  routes: Array<string>;
  service: string;
  status: string
};

export type LivenessResponse = {
  service: string;
  status: string;
  version: string
};

export type PricingEstimatesCreateEstimateResponseLinesItem = EstimateLinesItem;

export type PricingFeeScheduleListFeeScheduleResponseFeesItem = FeeScheduleFeesItem;

export type CreateEstimateRequest = ForkLaunchSdkRequest<
  never,
  never,
  EstimateRequest,
  ForkLaunchHeaders
>;

export type CreateEstimateResponse =
  | {
      code: 200;
      status: 200;
      contentType: 'application/json';
      response: Estimate;
    }
  | ForkLaunchSdkResponse<
      Record<400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503, EndpointFailure>,
      never,
      Record<number, 'application/json'>
    >
  | ForkLaunchSdkResponse<Omit<ForkLaunchErrorResponses, 200 | 400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503>>;

export type ListFeeScheduleRequest = ForkLaunchSdkRequest<
  never,
  never,
  never,
  ForkLaunchHeaders
>;

export type ListFeeScheduleResponse =
  | {
      code: 200;
      status: 200;
      contentType: 'application/json';
      response: FeeSchedule;
    }
  | ForkLaunchSdkResponse<
      Record<400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503, EndpointFailure>,
      never,
      Record<number, 'application/json'>
    >
  | ForkLaunchSdkResponse<Omit<ForkLaunchErrorResponses, 200 | 400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503>>;

export type GetHealthRequest = ForkLaunchSdkRequest<
  never,
  never,
  never,
  ForkLaunchHeaders
>;

export type GetHealthResponse =
  | {
      code: 200;
      status: 200;
      contentType: 'application/json';
      response: HealthResponse;
    }
  | ForkLaunchSdkResponse<
      Record<400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503, EndpointFailure>,
      never,
      Record<number, 'application/json'>
    >
  | ForkLaunchSdkResponse<Omit<ForkLaunchErrorResponses, 200 | 400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503>>;

export type GetLivenessRequest = ForkLaunchSdkRequest<
  never,
  never,
  never,
  ForkLaunchHeaders
>;

export type GetLivenessResponse =
  | {
      code: 200;
      status: 200;
      contentType: 'application/json';
      response: LivenessResponse;
    }
  | ForkLaunchSdkResponse<
      Record<400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503, EndpointFailure>,
      never,
      Record<number, 'application/json'>
    >
  | ForkLaunchSdkResponse<Omit<ForkLaunchErrorResponses, 200 | 400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503>>;

export type GetReadinessRequest = ForkLaunchSdkRequest<
  never,
  never,
  never,
  ForkLaunchHeaders
>;

export type GetReadinessResponse =
  | {
      code: 200;
      status: 200;
      contentType: 'application/json';
      response: HealthResponse;
    }
  | ForkLaunchSdkResponse<
      Record<400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503, EndpointFailure>,
      never,
      Record<number, 'application/json'>
    >
  | ForkLaunchSdkResponse<Omit<ForkLaunchErrorResponses, 200 | 400 | 401 | 403 | 404 | 408 | 409 | 413 | 415 | 429 | 500 | 502 | 503>>;

export type PricingSdkClient = {
  estimates: {
    createEstimate: (input: CreateEstimateRequest) => Promise<CreateEstimateResponse>;
  };
  feeSchedule: {
    listFeeSchedule: (input?: ListFeeScheduleRequest) => Promise<ListFeeScheduleResponse>;
  };
  health: {
    getHealth: (input?: GetHealthRequest) => Promise<GetHealthResponse>;
    getLiveness: (input?: GetLivenessRequest) => Promise<GetLivenessResponse>;
    getReadiness: (input?: GetReadinessRequest) => Promise<GetReadinessResponse>;
  };
};
