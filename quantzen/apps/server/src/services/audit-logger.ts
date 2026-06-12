interface LoggerLike {
  info(payload: Record<string, unknown>): void;
  warn(payload: Record<string, unknown>): void;
}

export class AuditLogger {
  public constructor(private readonly logger: LoggerLike) {}

  public event(name: string, fields: Record<string, unknown>): void {
    this.logger.info({ event: name, ...fields });
  }

  public warn(name: string, fields: Record<string, unknown>): void {
    this.logger.warn({ event: name, ...fields });
  }
}
