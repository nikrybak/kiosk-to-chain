import { isDomainError, type ErrorKind } from "~/modules/errors";
import { logger } from "~/modules/logger";

import type { ErrorDto } from "./dto";

export const httpStatus = {
  ok: 200,
  created: 201,
  invalid: 400,
  not_found: 404,
  conflict: 409,
  failure: 500,
} as const satisfies Readonly<Record<ErrorKind | "ok" | "created" | "failure", number>>;

const failure: ErrorDto = {
  code: "internal",
  message: "Что-то пошло не так на сервере. Обновите страницу и попробуйте ещё раз",
};

export async function respond<T>(
  work: () => T | Promise<T>,
  status: number = httpStatus.ok,
): Promise<Response> {
  try {
    return Response.json(await work(), { status });
  } catch (error) {
    if (isDomainError(error)) {
      const body: ErrorDto = { code: error.code, message: error.message };
      return Response.json(body, { status: httpStatus[error.kind] });
    }
    logger.error("request failed", { error: String(error) });
    return Response.json(failure, { status: httpStatus.failure });
  }
}
