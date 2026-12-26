/** Pure domain: example resource ("item") state machine. */
export const itemStatuses = ['draft', 'active', 'archived'] as const;
export type ItemStatus = (typeof itemStatuses)[number];

const transitions: Record<ItemStatus, readonly ItemStatus[]> = {
	draft: ['active', 'archived'],
	active: ['archived'],
	archived: []
};

export function canTransition(from: ItemStatus, to: ItemStatus): boolean {
	return transitions[from].includes(to);
}
