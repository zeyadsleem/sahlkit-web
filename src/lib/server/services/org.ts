import type { Db } from '../db';
import * as s from '../db/schema';
import { resolveTenant, toEffect, type Tenant } from './tenant';

function slugify(name: string): string {
	const base = name
		.toLowerCase()
		.trim()
		.replace(/[^\p{L}\p{N}]+/gu, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 40);
	return `${base || 'org'}-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Onboarding: create the user's organization (role=owner) + labelled demo
 * items. Idempotent under retries/races: unique membership(user_id) is the
 * guard; the loser returns the winner's tenant instead of a second org.
 */
async function createOrganizationImpl(db: Db, userId: string, name: string): Promise<Tenant> {
	const existing = await resolveTenant(db, userId);
	if (existing) return existing;
	const orgId = crypto.randomUUID();
	const now = new Date();
	try {
		await db.batch([
			db.insert(s.organization).values({ id: orgId, name, slug: slugify(name), createdAt: now }),
			db.insert(s.membership).values({
				id: crypto.randomUUID(),
				organizationId: orgId,
				userId,
				role: 'owner',
				createdAt: now
			})
		]);
	} catch (err) {
		const winner = await resolveTenant(db, userId);
		if (winner) return winner;
		throw err;
	}
	const demoTitles = ['عنصر تجريبي — احذفه وابدأ', 'Demo item — delete me', 'مهمة مثال ثالثة'];
	for (const [i, title] of demoTitles.entries()) {
		await db.insert(s.item).values({
			id: crypto.randomUUID(),
			organizationId: orgId,
			title,
			status: i === 0 ? 'active' : 'draft',
			version: 1,
			createdBy: userId,
			createdAt: now,
			updatedAt: now
		});
	}
	await db.insert(s.outbox).values({
		id: crypto.randomUUID(),
		organizationId: orgId,
		type: 'email.welcome',
		payloadJson: JSON.stringify({ userId, organizationName: name }),
		status: 'pending',
		attempts: 0,
		createdAt: now
	});
	const tenant = await resolveTenant(db, userId);
	if (!tenant) throw new Error('organization created but tenant unresolved');
	return tenant;
}

export async function organizationCount(db: Db): Promise<number> {
	const rows = await db.select({ id: s.organization.id }).from(s.organization).limit(1);
	return rows.length;
}

export const createOrganization = (db: Db, userId: string, name: string) =>
	toEffect(() => createOrganizationImpl(db, userId, name));
