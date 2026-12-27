/**
 * Active-route matching for navigation chrome.
 * Exact match for the home route; segment-boundary prefix match for the
 * rest, so /admin/users highlights /admin but /administrator does not.
 * Extra `match` prefixes let one tab own sibling flows
 * (e.g. my-appointments also owns /payment and /review).
 */
export function isActivePath(pathname: string, href: string, match: string[] = []): boolean {
	const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
	for (const prefix of [href, ...match]) {
		if (prefix === '/') {
			if (clean === '/') return true;
		} else if (clean === prefix || clean.startsWith(prefix + '/')) {
			return true;
		}
	}
	return false;
}
