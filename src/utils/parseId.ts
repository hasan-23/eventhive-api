import { AppError } from "./AppError";

export function parsePositiveIntId(
  rawId: string | string[] | undefined,
  fieldName = "id"
): number {
  if (typeof rawId !== "string" || !/^\d+$/.test(rawId.trim())) {
    throw new AppError(400, `Invalid ${fieldName}`);
  }

  const parsed = Number(rawId.trim());
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(400, `Invalid ${fieldName}`);
  }

  return parsed;
}
