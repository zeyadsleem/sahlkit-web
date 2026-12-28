# Security

Floors: Better Auth sessions (never hand-rolled), RBAC enforced
server-side, fail closed on any auth lookup error, tenant/owner from
session only (never client headers/body), no default role. Passwords:
min 12, reject email/name/common/repeated, validated server-side.
No secrets in code or repo; production rejects development secrets.
WebMCP tools are safe-only: no money/delete/send without explicit
confirmation. Guarded ALTER, 100-parameter chunking, backup before
production deletion, audit + request_id on mutations.

Concurrency is security here: guards inside SQL/constraints, conditional
versioned transitions, idempotency keys scoped to owner with payload
fingerprint. See AGENTS.md; details live in code and tests, not prose.
