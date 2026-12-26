import type { RequestHandler } from './$types';
import { createApi } from '#lib/server/api/app.ts';

const handler: RequestHandler = ({ request }) => createApi().fetch(request);
export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
