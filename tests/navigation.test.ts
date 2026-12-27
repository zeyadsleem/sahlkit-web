import { describe, expect, it } from 'vite-plus/test';
import { isActivePath } from '#lib/features/navigation/nav.ts';

describe('bottom-nav active matching', () => {
	it('home is exact only', () => {
		expect(isActivePath('/', '/')).toBe(true);
		expect(isActivePath('/admin', '/')).toBe(false);
	});
	it('section owns its subroutes, not lookalike prefixes', () => {
		expect(isActivePath('/admin', '/admin')).toBe(true);
		expect(isActivePath('/admin/users', '/admin')).toBe(true);
		expect(isActivePath('/administrator', '/admin')).toBe(false);
		expect(isActivePath('/dashboard/', '/dashboard')).toBe(true);
	});
	it('extra match prefixes own sibling flows', () => {
		expect(isActivePath('/payment', '/my-appointments', ['/payment', '/review'])).toBe(true);
		expect(isActivePath('/book/alnokhba-clinic', '/book/alnokhba-clinic', ['/book'])).toBe(true);
		expect(isActivePath('/account', '/my-appointments', ['/payment'])).toBe(false);
	});
});
