/** Arabic-aware instant search normalization (pure domain). */
export function normalizeSearchText(input: string): string {
	return input
		.toLowerCase()
		.replace(/[\u064B-\u0652\u0670\u0640]/g, '') // diacritics + tatweel
		.replace(/[إأآا]/g, 'ا')
		.replace(/ى/g, 'ي')
		.replace(/ة/g, 'ه')
		.replace(/ؤ/g, 'و')
		.replace(/ئ/g, 'ي')
		.trim();
}

export function matchesSearch(haystack: string, query: string): boolean {
	const q = normalizeSearchText(query);
	if (!q) return true;
	const h = normalizeSearchText(haystack);
	return q.split(/\s+/).every((word) => h.includes(word));
}
