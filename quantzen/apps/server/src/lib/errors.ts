export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: Record<string, unknown> | undefined;

  public constructor(statusCode: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const toErrorBody = (error: unknown, includeStack: boolean): Record<string, unknown> => {
  if (error instanceof AppError) {
    return {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
        ...(includeStack ? { stack: error.stack } : {})
      }
    };
  }

  const generic = error instanceof Error ? error : new Error('Unknown error');
  return {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      ...(includeStack ? { stack: generic.stack } : {})
    }
  };
};
