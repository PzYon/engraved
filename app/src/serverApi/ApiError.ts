import { IApiError } from "./IApiError";

export class ApiError extends Error {
  constructor(
    public status: number,
    public apiError: IApiError | null,
  ) {
    super(`${status}: ${apiError?.message || "-"}`);
  }
}
