export type FormattedKeyraApiError = {
  code?: string;
  message: string;
};

/** Normalize KEYRA Partner `{ error, message }` and OAuth `{ error, error_description }` bodies. */
export function formatKeyraApiError(status: number, body: unknown): FormattedKeyraApiError {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const code = typeof record.error === "string" ? record.error : undefined;
    const description =
      typeof record.message === "string"
        ? record.message
        : typeof record.error_description === "string"
          ? record.error_description
          : undefined;
    if (code && description) {
      return { code, message: `${code}: ${description}` };
    }
    if (description) {
      return { code, message: description };
    }
    if (code) {
      return { code, message: code };
    }
  }
  return { message: `Keyra request failed (${status})` };
}
