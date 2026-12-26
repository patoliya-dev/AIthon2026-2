import type { ErrorRequestHandler } from 'express';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const notFound = () => new ApiError(404, 'Not found');
export const invalidBody = () => new ApiError(400, 'Invalid request body');

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  // Express throws URIError when a path such as /todos/% cannot be decoded.
  if (error instanceof URIError) return notFound();
  console.error(error);
  return new ApiError(500, 'Internal server error');
}

// Express recognises an error handler by its four parameters.
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const { status, message } = toApiError(error);
  res.status(status).json({ error: message });
};
