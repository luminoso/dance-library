import { ERROR_CODES, type ErrorCode, type ErrorResponse } from "../../shared/types.ts";

export class ApiError extends Error {
  /** 0 when no answer came back. */
  readonly status: number;
  readonly code: ErrorCode | "unreachable";
  /** Only with `would_publish`. */
  readonly becomesPublic: number;

  constructor(status: number, body?: Partial<ErrorResponse> | null) {
    super(body?.message ?? (status ? `The library answered ${status}` : "No answer"));
    this.name = "ApiError";
    this.status = status;
    this.code = ERROR_CODES.find((code) => code === body?.code) ?? codeOf(status);
    this.becomesPublic = body?.becomesPublic ?? 0;
  }
}

/** For answers that come from something in front of the library, which knows no codes. */
function codeOf(status: number): ApiError["code"] {
  if (status === 0) return "unreachable";
  if (status === 400 || status === 413) return "invalid";
  if (status === 401) return "signed_out";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 502 && status <= 504) return "unavailable";
  return "failed";
}

export const hasCode = (error: unknown, code: ApiError["code"]): boolean =>
  error instanceof ApiError && error.code === code;

/** The locale key of the text that tells a person what went wrong. */
export const errorKey = (error: unknown): string =>
  `errors.${error instanceof ApiError ? error.code : "failed"}`;

/** The library itself could not be reached, which says nothing about what was asked for. */
export const isOutage = (error: unknown): boolean =>
  hasCode(error, "unreachable") || hasCode(error, "unavailable");

/** An answer of 400 to 499 stays the same however often it is asked for. */
export const shouldRetry = (failures: number, error: unknown): boolean =>
  failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500);
