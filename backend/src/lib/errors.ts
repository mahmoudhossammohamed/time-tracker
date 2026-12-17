export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export const httpError = (statusCode: number, message: string) =>
  new HttpError(statusCode, message);