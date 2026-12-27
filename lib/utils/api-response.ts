import { NextResponse } from "next/server";
import type {
  ApiErrorCode,
  ApiErrorResponse,
  ApiMeta,
  ApiSuccessResponse,
} from "@/types/api";

export function apiSuccess<T>(
  data: T,
  message = "Request completed",
  options?: { status?: number; meta?: Omit<ApiMeta, "timestamp"> }
) {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    data,
    message,
    ...(options?.meta
      ? { meta: { ...options.meta, timestamp: new Date().toISOString() } }
      : { meta: { timestamp: new Date().toISOString() } }),
  };

  return NextResponse.json(payload, { status: options?.status ?? 200 });
}

export function apiError(
  code: ApiErrorCode,
  message: string,
  options?: {
    status?: number;
    details?: Record<string, unknown> | string[];
  }
) {
  const statusMap: Record<ApiErrorCode, number> = {
    BAD_REQUEST: 400,
    VALIDATION_ERROR: 422,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    RATE_LIMITED: 429,
    SERVICE_UNAVAILABLE: 503,
    INTERNAL_ERROR: 500,
  };

  const payload: ApiErrorResponse = {
    success: false,
    data: null,
    message,
    error: {
      code,
      ...(options?.details ? { details: options.details } : {}),
    },
    meta: { timestamp: new Date().toISOString() },
  };

  return NextResponse.json(payload, { status: options?.status ?? statusMap[code] });
}
