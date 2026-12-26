import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import type { ContractRouterClient } from '@orpc/contract';
import type { Contract } from '#lib/shared/contract.ts';

const link = new RPCLink({
	url: () =>
		typeof window === 'undefined'
			? 'http://localhost/api/rpc'
			: `${window.location.origin}/api/rpc`,
	fetch: (request, init) => fetch(request, { ...init, signal: AbortSignal.timeout(20_000) })
});
export const rpc: ContractRouterClient<Contract> = createORPCClient(link);
