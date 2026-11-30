import pino from 'pino';

export const REALTIME_REDACT_PATHS = [
  'authorization',
  'headers.authorization',
  'req.headers.authorization',
  'cookie',
  'headers.cookie',
  'req.headers.cookie',
  'set-cookie',
  'access_token',
  'refresh_token',
  'token',
  'accessToken',
  'refreshToken',
  'password',
  'newPassword',
  'oldPassword',
  'secret',
  'clientSecret',
  'otp',
  'emailToken',
  'email',
];

export class PinoRealtimeLogger {
  private logger: pino.Logger;

  constructor(
    serviceName: string = 'vibegrid-realtime-gateway',
    options?: { logLevel?: string; nodeEnv?: string }
  ) {
    const level = options?.logLevel || 'info';
    const env = options?.nodeEnv || 'development';

    this.logger = pino({
      name: serviceName,
      level,
      redact: {
        paths: REALTIME_REDACT_PATHS,
        censor: '[REDACTED]',
      },
      base: { service: serviceName, env },
      timestamp: pino.stdTimeFunctions.isoTime,
    });
  }

  public info(message: string, context?: Record<string, any>): void {
    this.logger.info(context || {}, message);
  }

  public warn(message: string, context?: Record<string, any>): void {
    this.logger.warn(context || {}, message);
  }

  public error(message: string, context?: Record<string, any>): void {
    this.logger.error(context || {}, message);
  }

  public debug(message: string, context?: Record<string, any>): void {
    this.logger.debug(context || {}, message);
  }
}
