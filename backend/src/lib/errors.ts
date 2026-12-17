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

export interface DbErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

const DB_ERRORS: Record<string, [number, string]> = {
  '23505': [409, 'Conflict, this record already exists or is already in progress'],
  '23503': [400, 'Referenced record does not exist'],
  '23514': [400, 'Value violates a rule'],
  '22P02': [400, 'Invalid id'],
};

/** Maps a Postgres/PostgREST error to an HttpError and throws it. */
export function dbError(error: DbErrorLike): never {
  const known = error.code ? DB_ERRORS[error.code] : undefined;
  if (known) throw httpError(known[0], known[1]);
  console.error('Unexpected database error', error);
  throw httpError(500, 'Database error');
}