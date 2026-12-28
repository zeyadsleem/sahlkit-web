// SPA by default (Zeyad, 2026-12-28): pages render in the browser;
// the Hono/oRPC API, auth, and endpoints stay server-side in the same
// deploy (modular monolith). Server load functions still answer as data
// requests. A marketing page may opt into prerender individually for
// SEO (`export const prerender = true` in its +page.ts) — never default.
export const ssr = false;
