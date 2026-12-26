import { describe, expect, it } from 'vite-plus/test';
import { passwordStrength, validatePassword } from '../src/lib/domain/password-policy';

describe('password policy', () => {
	it('rejects password equal to email (the reported bug)', () => {
		expect(validatePassword('zeyadsleem1@gmail.com', { email: 'zeyadsleem1@gmail.com' })).toContain(
			'equals_email'
		);
		expect(validatePassword('ZeyadSleem1', { email: 'zeyadsleem1@gmail.com' })).toContain(
			'equals_email'
		);
	});
	it('rejects short, name, common, repeated', () => {
		expect(validatePassword('Short1!')).toContain('too_short');
		expect(validatePassword('Zeyad Sleem', { name: 'Zeyad Sleem' })).toContain('equals_name');
		expect(validatePassword('password123')).toContain('common');
		expect(validatePassword('aaaaaaaaaaaa')).toContain('repeated');
	});
	it('accepts a strong passphrase', () => {
		expect(
			validatePassword('correct-horse-battery-42!', { email: 'a@b.com', name: 'A B' })
		).toEqual([]);
		expect(passwordStrength('correct-horse-battery-42!')).toBeGreaterThanOrEqual(3);
		expect(passwordStrength('password123')).toBeLessThanOrEqual(1);
	});
});
