import { describe, expect, it } from 'vitest';
import { todoDataSchema } from './schema';

const valid = {
	title: '  Arroser les plantes  ',
	notes: '   ',
	assigneeId: null,
	category: '',
	dueDate: '2026-12-24',
	doneAt: null
};

describe('todoDataSchema', () => {
	it('nettoie les textes et transforme les champs vides en null', () => {
		expect(todoDataSchema.parse(valid)).toEqual({
			title: 'Arroser les plantes',
			notes: null,
			assigneeId: null,
			category: null,
			dueDate: '2026-12-24',
			doneAt: null
		});
	});

	it('refuse un titre vide, une date mal formée ou un assigné qui n’est pas un UUID', () => {
		expect(todoDataSchema.safeParse({ ...valid, title: '   ' }).success).toBe(false);
		expect(todoDataSchema.safeParse({ ...valid, dueDate: '24/12/2026' }).success).toBe(false);
		expect(todoDataSchema.safeParse({ ...valid, assigneeId: 'alice' }).success).toBe(false);
	});
});
