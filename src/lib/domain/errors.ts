/**
 * Typed service errors (Effect error channel). Every failure a service can
 * produce is one of these tagged classes — the oRPC boundary maps them
 * exhaustively to status codes, and tests assert on `_tag`/`code`, never on
 * message strings. `code` is the stable machine-readable contract.
 */
export type ServiceErrorCode =
	| 'unauthorized'
	| 'forbidden'
	| 'not_found'
	| 'conflict'
	| 'stale'
	| 'invalid'
	| 'rate_limited'
	| 'internal';

export class ServiceError extends Error {
	readonly _tag: string = 'ServiceError';
	constructor(
		public code: ServiceErrorCode,
		message: string
	) {
		super(message);
		this.name = new.target.name;
	}
}

export class UnauthorizedError extends ServiceError {
	override readonly _tag = 'UnauthorizedError' as const;
	constructor(message = 'unauthorized') {
		super('unauthorized', message);
	}
}
export class ForbiddenError extends ServiceError {
	override readonly _tag = 'ForbiddenError' as const;
	constructor(message = 'forbidden') {
		super('forbidden', message);
	}
}
export class NotFoundError extends ServiceError {
	override readonly _tag = 'NotFoundError' as const;
	constructor(message = 'not found') {
		super('not_found', message);
	}
}
export class ConflictError extends ServiceError {
	override readonly _tag = 'ConflictError' as const;
	constructor(message = 'conflict') {
		super('conflict', message);
	}
}
export class StaleError extends ServiceError {
	override readonly _tag = 'StaleError' as const;
	constructor(message = 'changed concurrently') {
		super('stale', message);
	}
}
export class InvalidError extends ServiceError {
	override readonly _tag = 'InvalidError' as const;
	constructor(message = 'invalid input') {
		super('invalid', message);
	}
}
/** Infrastructure failure (DB/driver/network): generic by construction.
 * The raw cause is kept server-side for logging only — `message` never
 * carries driver text, so nothing downstream can leak it to a client. */
export class InternalError extends ServiceError {
	override readonly _tag = 'InternalError' as const;
	constructor(cause?: unknown) {
		super('internal', 'internal error');
		this.cause = cause;
	}
}

export class RateLimitedError extends ServiceError {
	override readonly _tag = 'RateLimitedError' as const;
	constructor(
		message = 'too many attempts',
		public retryAfterSeconds = 60
	) {
		super('rate_limited', message);
	}
}

/** The full typed failure union services return in their Effect channel. */
export type ServiceFailure =
	| UnauthorizedError
	| ForbiddenError
	| NotFoundError
	| ConflictError
	| StaleError
	| InvalidError
	| RateLimitedError
	| InternalError;

export function isServiceFailure(err: unknown): err is ServiceFailure {
	return err instanceof ServiceError;
}
