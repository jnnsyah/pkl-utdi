import { describe, expect, it } from 'vitest';
import { RateLimiter } from './rate-limit.js';

describe('RateLimiter', () => {
	it('blocks after maxAttempts within the window and resets after window expires', () => {
		const limiter = new RateLimiter(3, 60_000);
		const t0 = 1_000_000;

		expect(limiter.isLimited('a', t0)).toBe(false);
		limiter.recordFailure('a', t0);
		limiter.recordFailure('a', t0 + 100);
		expect(limiter.isLimited('a', t0 + 200)).toBe(false);
		limiter.recordFailure('a', t0 + 300);
		expect(limiter.isLimited('a', t0 + 400)).toBe(true);
		expect(limiter.isLimited('a', t0 + 60_000)).toBe(false);

		limiter.recordFailure('b', t0);
		limiter.reset('b');
		expect(limiter.isLimited('b', t0)).toBe(false);
	});
});
