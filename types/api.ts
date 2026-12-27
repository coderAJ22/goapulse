export interface ApiMeta {
  page?: number;
  pageSize?: number;
  total?: number;
  timestamp: string;
  source?: "live" | "demo" | "computed";
  confidence?: "low" | "medium" | "high";
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message: string;
  meta?: ApiMeta;
}

export interface ApiErrorDetail {
  code: ApiErrorCode;
  details?: Record<string, unknown> | string[];
}

export interface ApiErrorResponse {
  success: false;
  data: null;
  message: string;
  error: ApiErrorDetail;
  meta?: ApiMeta;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export interface PaginationParams {
  page?: number;
  pageSize?: number;
}
