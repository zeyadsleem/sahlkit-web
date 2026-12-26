import { and, desc, eq, gt, ne } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import type { Role } from '../../domain/rbac';
import { ConflictError, ForbiddenError, InvalidError, NotFoundError } from '../../domain/errors';
import { audit, requirePermission, toEffect, type Tenant } from './tenant';
import { notify } from './notifications';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function sha256Hex(value: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function assertCanGrant(tenant: Tenant, role: Role) {
	if (role === 'owner') throw new ForbiddenError('owner role cannot be granted');
	if (role === 'admin' && tenant.role !== 'owner')
		throw new ForbiddenError('only the owner can grant admin');
}

async function targetMember(db: Db, tenant: Tenant, userId: string) {
	const rows = await db
		.select({ role: s.membership.role, email: s.user.email, name: s.user.name })
		.from(s.membership)
		.innerJoin(s.user, eq(s.user.id, s.membership.userId))
		.where(
			and(eq(s.membership.organizationId, tenant.organizationId), eq(s.membership.userId, userId))
		)
		.limit(1);
	if (!rows[0]) throw new NotFoundError('member not found');
	return rows[0];
}

function assertCanManageTarget(tenant: Tenant, targetRole: string, targetUserId: string) {
	if (targetRole === 'owner') throw new ForbiddenError('the owner cannot be changed or removed');
	if (targetUserId === tenant.userId)
		throw new ForbiddenError('you cannot change or remove yourself');
	if (targetRole === 'admin' && tenant.role !== 'owner')
		throw new ForbiddenError('only the owner can manage admins');
}

/**
 * Invite by email. The partial unique index (one pending invite per
 * org+email) is the race guard; the token is stored hashed, single-use,
 * and delivered via the outbox (payload cleared after send).
 */
async function inviteMemberImpl(
	db: Db,
	tenant: Tenant,
	input: { email: string; role: Role; baseUrl: string }
) {
	requirePermission(tenant, 'members:write');
	assertCanGrant(tenant, input.role);
	const email = input.email.trim().toLowerCase();
	const existingMember = await db
		.select({ id: s.membership.id })
		.from(s.membership)
		.innerJoin(s.user, eq(s.user.id, s.membership.userId))
		.where(and(eq(s.membership.organizationId, tenant.organizationId), eq(s.user.email, email)))
		.limit(1);
	if (existingMember[0]) throw new ConflictError('already a member of this organization');

	const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
	const token = [...tokenBytes].map((b) => b.toString(16).padStart(2, '0')).join('');
	const now = new Date();
	const invitationId = crypto.randomUUID();
	try {
		await db.batch([
			db.insert(s.invitation).values({
				id: invitationId,
				organizationId: tenant.organizationId,
				email,
				role: input.role,
				tokenHash: await sha256Hex(token),
				status: 'pending',
				invitedBy: tenant.userId,
				expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
				createdAt: now
			}),
			db.insert(s.outbox).values({
				id: crypto.randomUUID(),
				organizationId: tenant.organizationId,
				type: 'email.invite',
				payloadJson: JSON.stringify({
					to: email,
					token,
					role: input.role,
					organizationName: tenant.organizationName,
					baseUrl: input.baseUrl
				}),
				status: 'pending',
				attempts: 0,
				createdAt: now
			})
		]);
	} catch {
		throw new ConflictError('a pending invitation already exists for this email');
	}
	await audit(db, tenant, 'member.invite', 'invitation', invitationId);
	// In-app layer too when the invitee already has an account.
	const invitee = await db
		.select({ id: s.user.id })
		.from(s.user)
		.where(eq(s.user.email, email))
		.limit(1);
	if (invitee[0]) {
		await notify(db, {
			organizationId: tenant.organizationId,
			userId: invitee[0].id,
			type: 'member.invited',
			title: `دعوة للانضمام إلى ${tenant.organizationName}`,
			body: `دورك: ${input.role}`,
			href: `/invite/${token}`,
			dedupeKey: `invite:${invitationId}`
		});
	}
	// The link is returned once to the inviter so it can be shared manually
	// (WhatsApp etc.) when email is in log mode — declared, not hidden.
	return { invitationId, email, role: input.role, invitePath: `/invite/${token}` };
}

async function listInvitationsImpl(db: Db, tenant: Tenant) {
	requirePermission(tenant, 'members:read');
	const rows = await db
		.select()
		.from(s.invitation)
		.where(eq(s.invitation.organizationId, tenant.organizationId))
		.orderBy(desc(s.invitation.createdAt))
		.limit(100);
	return rows.map((r) => ({
		id: r.id,
		email: r.email,
		role: r.role,
		status: r.status === 'pending' && r.expiresAt < new Date() ? 'expired' : r.status,
		expiresAt: r.expiresAt.toISOString(),
		createdAt: r.createdAt.toISOString()
	}));
}

/** Conditional claim: only a still-pending invitation can be revoked. */
async function revokeInvitationImpl(db: Db, tenant: Tenant, id: string) {
	requirePermission(tenant, 'members:write');
	const updated = await db
		.update(s.invitation)
		.set({ status: 'revoked' })
		.where(
			and(
				eq(s.invitation.id, id),
				eq(s.invitation.organizationId, tenant.organizationId),
				eq(s.invitation.status, 'pending')
			)
		)
		.returning({ id: s.invitation.id });
	if (!updated[0]) throw new NotFoundError('pending invitation not found');
	await audit(db, tenant, 'member.invite.revoke', 'invitation', id);
	return { id };
}

/**
 * Accept an invitation. The invitation row is claimed conditionally
 * (pending + unexpired + email match); membership insert is guarded by the
 * unique indexes, with compensation (revert to pending) if the user already
 * belongs to an organization (phase 1: one org per user).
 */
export async function acceptInvitationImpl(
	db: Db,
	user: { id: string; email: string },
	token: string
): Promise<Tenant> {
	const tokenHash = await sha256Hex(token);
	const rows = await db
		.select()
		.from(s.invitation)
		.where(eq(s.invitation.tokenHash, tokenHash))
		.limit(1);
	const invite = rows[0];
	if (!invite) throw new NotFoundError('invitation not found');
	if (invite.email !== user.email.trim().toLowerCase())
		throw new ForbiddenError('this invitation was sent to a different email');
	if (invite.status !== 'pending' || invite.expiresAt < new Date())
		throw new ConflictError('invitation is no longer valid');

	const claimed = await db
		.update(s.invitation)
		.set({ status: 'accepted', acceptedAt: new Date() })
		.where(
			and(
				eq(s.invitation.id, invite.id),
				eq(s.invitation.status, 'pending'),
				gt(s.invitation.expiresAt, new Date())
			)
		)
		.returning({ id: s.invitation.id });
	if (!claimed[0]) throw new ConflictError('invitation was already used');

	try {
		await db.insert(s.membership).values({
			id: crypto.randomUUID(),
			organizationId: invite.organizationId,
			userId: user.id,
			role: invite.role,
			createdAt: new Date()
		});
	} catch {
		// Compensation: give the invitation back instead of consuming it.
		await db
			.update(s.invitation)
			.set({ status: 'pending', acceptedAt: null })
			.where(and(eq(s.invitation.id, invite.id), eq(s.invitation.status, 'accepted')));
		throw new ConflictError('you already belong to an organization');
	}
	const org = await db
		.select({ name: s.organization.name, slug: s.organization.slug })
		.from(s.organization)
		.where(eq(s.organization.id, invite.organizationId))
		.limit(1);
	const tenant: Tenant = {
		userId: user.id,
		organizationId: invite.organizationId,
		organizationName: org[0]?.name ?? '',
		organizationSlug: org[0]?.slug ?? '',
		role: invite.role as Role
	};
	await audit(db, tenant, 'member.join', 'membership', user.id);
	await notify(db, {
		organizationId: invite.organizationId,
		userId: invite.invitedBy,
		type: 'member.joined',
		title: `${user.email} انضم إلى ${tenant.organizationName}`,
		href: '/admin',
		dedupeKey: `joined:${invite.id}`
	});
	return tenant;
}

/** Role change as conditional claim on the role we read (CAS). */
async function changeMemberRoleImpl(db: Db, tenant: Tenant, input: { userId: string; role: Role }) {
	requirePermission(tenant, 'members:write');
	assertCanGrant(tenant, input.role);
	const target = await targetMember(db, tenant, input.userId);
	assertCanManageTarget(tenant, target.role, input.userId);
	if (target.role === input.role) return { userId: input.userId, role: input.role };
	const updated = await db
		.update(s.membership)
		.set({ role: input.role })
		.where(
			and(
				eq(s.membership.organizationId, tenant.organizationId),
				eq(s.membership.userId, input.userId),
				eq(s.membership.role, target.role)
			)
		)
		.returning({ id: s.membership.id });
	if (!updated[0]) throw new ConflictError('member changed concurrently');
	await audit(db, tenant, `member.role.${input.role}`, 'membership', input.userId);
	await notify(db, {
		organizationId: tenant.organizationId,
		userId: input.userId,
		type: 'member.role',
		title: `اتغير دورك في ${tenant.organizationName} إلى ${input.role}`,
		href: '/admin',
		emailTo: target.email
	});
	return { userId: input.userId, role: input.role };
}

/** Removal as conditional delete (never the owner, never yourself). */
async function removeMemberImpl(db: Db, tenant: Tenant, userId: string) {
	requirePermission(tenant, 'members:write');
	const target = await targetMember(db, tenant, userId);
	assertCanManageTarget(tenant, target.role, userId);
	const deleted = await db
		.delete(s.membership)
		.where(
			and(
				eq(s.membership.organizationId, tenant.organizationId),
				eq(s.membership.userId, userId),
				ne(s.membership.role, 'owner')
			)
		)
		.returning({ id: s.membership.id });
	if (!deleted[0]) throw new ConflictError('member changed concurrently');
	await audit(db, tenant, 'member.remove', 'membership', userId);
	await notify(db, {
		organizationId: tenant.organizationId,
		userId,
		type: 'member.removed',
		title: `تمت إزالتك من ${tenant.organizationName}`,
		emailTo: target.email
	});
	return { userId };
}

async function renameOrganizationImpl(db: Db, tenant: Tenant, name: string) {
	requirePermission(tenant, 'org:manage');
	const trimmed = name.trim();
	if (trimmed.length < 2 || trimmed.length > 80) throw new InvalidError('invalid name');
	await db
		.update(s.organization)
		.set({ name: trimmed })
		.where(eq(s.organization.id, tenant.organizationId));
	await audit(db, tenant, 'org.rename', 'organization', tenant.organizationId);
	return { name: trimmed };
}

export const inviteMember = (
	db: Db,
	tenant: Tenant,
	input: { email: string; role: Role; baseUrl: string }
) => toEffect(() => inviteMemberImpl(db, tenant, input));
export const listInvitations = (db: Db, tenant: Tenant) =>
	toEffect(() => listInvitationsImpl(db, tenant));
export const revokeInvitation = (db: Db, tenant: Tenant, id: string) =>
	toEffect(() => revokeInvitationImpl(db, tenant, id));
export const acceptInvitation = (db: Db, user: { id: string; email: string }, token: string) =>
	toEffect(() => acceptInvitationImpl(db, user, token));
export const changeMemberRole = (db: Db, tenant: Tenant, input: { userId: string; role: Role }) =>
	toEffect(() => changeMemberRoleImpl(db, tenant, input));
export const removeMember = (db: Db, tenant: Tenant, userId: string) =>
	toEffect(() => removeMemberImpl(db, tenant, userId));
export const renameOrganization = (db: Db, tenant: Tenant, name: string) =>
	toEffect(() => renameOrganizationImpl(db, tenant, name));
