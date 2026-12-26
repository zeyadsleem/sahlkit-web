/** Pure domain: roles & permissions. No imports from server/UI/DB (onion core). */
export const roles = ['owner', 'admin', 'member', 'viewer'] as const;
export type Role = (typeof roles)[number];

export const permissions = [
	'items:read',
	'items:write',
	'items:transition',
	'members:read',
	'members:write',
	'admin:read',
	'billing:read',
	'billing:write',
	'org:manage',
	'bookings:read',
	'bookings:write',
	'store:read',
	'store:write',
	'crm:read',
	'crm:write'
] as const;
export type Permission = (typeof permissions)[number];

const matrix: Record<Role, readonly Permission[]> = {
	owner: permissions,
	admin: [
		'items:read',
		'items:write',
		'items:transition',
		'members:read',
		'members:write',
		'admin:read',
		'members:write',
		'admin:read',
		'billing:read',
		'billing:write',
		'org:manage',
		'bookings:read',
		'bookings:write',
		'store:read',
		'store:write',
		'crm:read',
		'crm:write'
	],
	member: [
		'items:read',
		'items:write',
		'items:transition',
		'bookings:read',
		'bookings:write',
		'store:read',
		'store:write',
		'crm:read',
		'crm:write'
	],
	viewer: ['items:read', 'bookings:read', 'store:read', 'crm:read']
};

export function can(role: Role, permission: Permission): boolean {
	return matrix[role].includes(permission);
}
