import { withDeadline } from './lifecycle';

export class CircuitOpenError extends Error {
  constructor(name: string) {
    super(`${name} is unavailable (circuit open)`);
    this.name = 'CircuitOpenError';
  }
}

type BreakerState = 'closed' | 'open' | 'half-open';

/**
 * Cuts off a failing dependency: after `failureThreshold` consecutive
 * failures (errors or timeouts) calls fail fast for `resetAfterMs` instead of
 * waiting on it, then one trial call decides whether to close again. Every
 * call is bounded by `timeoutMs`.
 */
export class CircuitBreaker {
  private state: BreakerState = 'closed';
  private failures = 0;
  private openedAt = 0;
  private trialInFlight = false;

  constructor(
    readonly name: string,
    private readonly options: {
      failureThreshold?: number;
      resetAfterMs?: number;
      timeoutMs?: number;
      now?: () => number;
      onStateChange?: (state: BreakerState, name: string) => void;
    } = {}
  ) {}

  get currentState(): BreakerState {
    if (
      this.state === 'open' &&
      this.now() - this.openedAt >= (this.options.resetAfterMs ?? 30_000)
    ) {
      return 'half-open';
    }
    return this.state;
  }

  private now() {
    return (this.options.now ?? Date.now)();
  }

  private transition(state: BreakerState) {
    if (this.state !== state) {
      this.state = state;
      this.options.onStateChange?.(state, this.name);
    }
  }

  async run<T>(call: () => Promise<T>): Promise<T> {
    const state = this.currentState;
    if (state === 'open' || (state === 'half-open' && this.trialInFlight)) {
      throw new CircuitOpenError(this.name);
    }
    if (state === 'half-open') {
      this.trialInFlight = true;
      this.transition('half-open');
    }
    try {
      const result = await withDeadline(
        call(),
        this.options.timeoutMs ?? 5_000,
        this.name
      );
      this.failures = 0;
      this.transition('closed');
      return result;
    } catch (error) {
      this.failures += 1;
      if (
        this.state === 'half-open' ||
        this.failures >= (this.options.failureThreshold ?? 5)
      ) {
        this.openedAt = this.now();
        this.transition('open');
      }
      throw error;
    } finally {
      if (state === 'half-open') this.trialInFlight = false;
    }
  }

  /** Runs `call`, or returns `fallback(error)` when it fails or the circuit is open. */
  async runOr<T>(call: () => Promise<T>, fallback: (error: unknown) => T): Promise<T> {
    try {
      return await this.run(call);
    } catch (error) {
      return fallback(error);
    }
  }
}
