interface Bucket {
	count: number;
	resetAt: number;
}

export class RateLimiter {
	private buckets = new Map<string, Bucket>();

	constructor(
		private readonly maxAttempts: number,
		private readonly windowMs: number
	) {}

	isLimited(key: string, now = Date.now()): boolean {
		const bucket = this.buckets.get(key);
		if (!bucket || now >= bucket.resetAt) {
			return false;
		}
		return bucket.count >= this.maxAttempts;
	}

	recordFailure(key: string, now = Date.now()): void {
		const bucket = this.buckets.get(key);
		if (!bucket || now >= bucket.resetAt) {
			if (this.buckets.size > 5000) {
				for (const [k, b] of this.buckets) {
					if (now >= b.resetAt) this.buckets.delete(k);
				}
			}
			this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
			return;
		}
		bucket.count += 1;
	}

	reset(key: string): void {
		this.buckets.delete(key);
	}
}
