/**
 * Public tenant page data (/t/[slug]) + branding settings.
 * Public read is slug-scoped and exposes only brand-safe fields (name,
 * brand color, WhatsApp, timezone, active products) — never members,
 * customers, orders or payments. Fail-closed: unknown/disabled slug = 404.
 */
import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '../db';
import * as s from '../db/schema';
import { InvalidError, NotFoundError } from '../../domain/errors';
import { formatEgp } from '../../domain/money';
import { isValidTimezone } from '../../domain/time-slots';
import { normalizePhone, whatsappLink } from '../../domain/whatsapp';
import { audit, requirePermission, toEffect, type Tenant } from './tenant';

export interface PublicTenant {
	name: string;
	slug: string;
	brandColor: string;
	whatsappLink: string | null;
	timezone: string;
	products: Array<{
		nameAr: string;
		nameEn: string;
		variants: Array<{ weightGrams: number; priceLabel: string; inStock: boolean }>;
	}>;
}

async function getPublicTenantImpl(db: Db, slug: string): Promise<PublicTenant> {
	const orgs = await db
		.select()
		.from(s.organization)
		.where(and(eq(s.organization.slug, slug), eq(s.organization.publicEnabled, true)))
		.limit(1);
	const org = orgs[0];
	if (!org) throw new NotFoundError('tenant not found');
	const variants = await db
		.select({
			productId: s.product.id,
			nameAr: s.product.nameAr,
			nameEn: s.product.nameEn,
			weightGrams: s.productVariant.weightGrams,
			pricePiasters: s.productVariant.pricePiasters,
			stock: s.productVariant.stock
		})
		.from(s.productVariant)
		.innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
		.where(and(eq(s.product.organizationId, org.id), eq(s.product.active, true)))
		.orderBy(asc(s.product.nameAr), asc(s.productVariant.weightGrams))
		.limit(200);
	const byProduct = new Map<string, PublicTenant['products'][number]>();
	for (const v of variants) {
		let entry = byProduct.get(v.productId);
		if (!entry) {
			entry = { nameAr: v.nameAr, nameEn: v.nameEn, variants: [] };
			byProduct.set(v.productId, entry);
		}
		entry.variants.push({
			weightGrams: v.weightGrams,
			priceLabel: formatEgp(v.pricePiasters),
			inStock: v.stock > 0
		});
	}
	return {
		name: org.name,
		slug: org.slug,
		brandColor: org.brandColor ?? '#0f766e',
		whatsappLink: org.whatsappPhone
			? whatsappLink(org.whatsappPhone, `أهلًا ${org.name}، عايز أستفسر عن خدمة.`)
			: null,
		timezone: org.timezone,
		products: [...byProduct.values()]
	};
}

async function updateBrandingImpl(
	db: Db,
	tenant: Tenant,
	input: {
		brandColor?: string;
		whatsappPhone?: string;
		timezone?: string;
		publicEnabled?: boolean;
	}
) {
	requirePermission(tenant, 'org:manage');
	if (input.brandColor && !/^#[0-9a-fA-F]{6}$/.test(input.brandColor))
		throw new InvalidError('brandColor must be #rrggbb');
	if (input.timezone && !isValidTimezone(input.timezone))
		throw new InvalidError('invalid timezone');
	const phone = input.whatsappPhone ? normalizePhone(input.whatsappPhone) : undefined;
	if (input.whatsappPhone && !phone) throw new InvalidError('invalid phone number');
	const updated = await db
		.update(s.organization)
		.set({
			...(input.brandColor !== undefined ? { brandColor: input.brandColor } : {}),
			...(phone !== undefined ? { whatsappPhone: phone } : {}),
			...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
			...(input.publicEnabled !== undefined ? { publicEnabled: input.publicEnabled } : {})
		})
		.where(eq(s.organization.id, tenant.organizationId))
		.returning();
	await audit(db, tenant, 'org.branding', 'organization', tenant.organizationId);
	const org = updated[0];
	return {
		slug: org.slug,
		brandColor: org.brandColor,
		whatsappPhone: org.whatsappPhone,
		timezone: org.timezone,
		publicEnabled: org.publicEnabled
	};
}

export const getPublicTenant = (db: Db, slug: string) =>
	toEffect(() => getPublicTenantImpl(db, slug));
export const updateBranding = (
	db: Db,
	tenant: Tenant,
	input: Parameters<typeof updateBrandingImpl>[2]
) => toEffect(() => updateBrandingImpl(db, tenant, input));
