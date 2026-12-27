/**
 * Public-booking catalog (server source of truth for price/duration).
 * The client mirrors ids for display (Paraglide names); the server never
 * trusts a client-sent price, duration or provider name. Replace these
 * demo rows with per-organization services/providers when onboarding
 * writes them to D1 — ids stay stable so stored bookings keep rendering.
 */
export interface CatalogService {
	id: string;
	mins: number;
	pricePiasters: number;
}
export interface CatalogProvider {
	id: string;
}
export const BOOKING_SERVICES: CatalogService[] = [
	{ id: 'consult', mins: 30, pricePiasters: 400_00 },
	{ id: 'follow', mins: 20, pricePiasters: 250_00 },
	{ id: 'clean', mins: 45, pricePiasters: 600_00 },
	{ id: 'laser', mins: 40, pricePiasters: 800_00 }
];
export const BOOKING_PROVIDERS: CatalogProvider[] = [
	{ id: 'sara' },
	{ id: 'khalid' },
	{ id: 'noura' },
	{ id: 'tariq' }
];
/** Tenant-local wall-clock slot starts offered on the public page. */
export const BOOKING_SLOTS = [
	'10:00',
	'10:30',
	'11:00',
	'12:00',
	'13:00',
	'16:00',
	'17:30',
	'19:00'
];
