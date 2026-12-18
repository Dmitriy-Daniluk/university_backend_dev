/**
 * Injectable clock — allows services to be tested with a fixed time.
 * The default implementation returns the real system time.
 */
export interface IClock {
  now(): Date;
}

export class SystemClock implements IClock {
  now(): Date {
    return new Date();
  }
}
