import type { Session, User } from 'better-auth';
import type { SahlEnv } from '#lib/server/env.ts';

declare global {
	namespace App {
		interface Locals {
			user: User | null;
			session: Session | null;
			requestId: string;
		}
		interface Platform {
			env: SahlEnv;
			ctx?: ExecutionContext;
			caches?: CacheStorage;
		}
	}
	namespace Cloudflare {
		interface Env extends SahlEnv {}
	}
}
export {};
