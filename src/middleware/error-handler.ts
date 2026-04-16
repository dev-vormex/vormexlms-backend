import type { NextFunction, Request, Response } from "express";

import { logger } from "../config/logger.js";

export function notFoundHandler(request: Request, response: Response) {
  return response.status(404).json({
    error: "Not Found",
    message: `Route ${request.method} ${request.originalUrl} does not exist.`,
  });
}

export function errorHandler(
  error: unknown,
  request: Request,
  response: Response,
  _next: NextFunction,
) {
  logger.error(
    {
      err: error,
      method: request.method,
      url: request.originalUrl,
    },
    "Unhandled API error",
  );

  return response.status(500).json({
    error: "Internal Server Error",
    message: error instanceof Error ? error.message : "Unexpected server error.",
  });
}
