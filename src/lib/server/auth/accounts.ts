import { eq } from 'drizzle-orm';
import type { Db } from '../db';
import { couples, users } from '../db/schema';
import type { SignupInput } from '#lib/features/auth/schemas.ts';
import {
	generateInviteCode,
	getDummyPasswordHash,
	hashPassword,
	normalizeInviteCode,
	verifyPassword
} from './crypto';

/** Un espace Catabulle accueille deux personnes, pas plus. */
export const MAX_COUPLE_MEMBERS = 2;

export type SignupResult =
	| { ok: true; userId: string; coupleId: string }
	| { ok: false; reason: 'email_taken' | 'invalid_invite' };

async function emailExists(db: Db, email: string) {
	const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
	return Boolean(row);
}

/**
 * Sans code : crée un nouvel espace avec un code d'invitation.
 * Avec code : rejoint l'espace correspondant, puis efface le code (l'espace est complet).
 */
export async function signup(db: Db, input: SignupInput): Promise<SignupResult> {
	if (await emailExists(db, input.email)) return { ok: false, reason: 'email_taken' };

	const userId = crypto.randomUUID();
	const passwordHash = await hashPassword(input.password);

	if (!input.inviteCode) {
		const coupleId = crypto.randomUUID();
		try {
			await db.batch([
				db.insert(couples).values({ id: coupleId, inviteCode: generateInviteCode() }),
				db.insert(users).values({
					id: userId,
					coupleId,
					email: input.email,
					displayName: input.displayName,
					passwordHash
				})
			]);
		} catch (err) {
			// Course avec une autre inscription sur le même email.
			if (await emailExists(db, input.email)) return { ok: false, reason: 'email_taken' };
			throw err;
		}
		return { ok: true, userId, coupleId };
	}

	const code = normalizeInviteCode(input.inviteCode);
	const [couple] = await db
		.select({ id: couples.id })
		.from(couples)
		.where(eq(couples.inviteCode, code));
	if (!couple) return { ok: false, reason: 'invalid_invite' };

	// Les deux requêtes s'exécutent dans une même transaction D1. L'insertion n'a lieu que si
	// le code est toujours valide et l'espace pas encore complet, ce qui protège contre deux
	// inscriptions simultanées avec le même code.
	// Requêtes D1 directes : le `batch` de drizzle ne prend pas en charge le SQL brut.
	const d1 = db.$client;
	let inserted: D1Result;
	try {
		[inserted] = await d1.batch([
			d1
				.prepare(
					`INSERT INTO users (id, couple_id, email, display_name, password_hash)
					SELECT ?1, ?2, ?3, ?4, ?5
					WHERE EXISTS (SELECT 1 FROM couples WHERE id = ?2 AND invite_code = ?6)
					AND (SELECT COUNT(*) FROM users WHERE couple_id = ?2) < ?7`
				)
				.bind(
					userId,
					couple.id,
					input.email,
					input.displayName,
					passwordHash,
					code,
					MAX_COUPLE_MEMBERS
				),
			d1
				.prepare(
					`UPDATE couples SET invite_code = NULL, updated_at = (unixepoch('subsec') * 1000)
					WHERE id = ?1 AND (SELECT COUNT(*) FROM users WHERE couple_id = ?1) >= ?2`
				)
				.bind(couple.id, MAX_COUPLE_MEMBERS)
		]);
	} catch (err) {
		if (await emailExists(db, input.email)) return { ok: false, reason: 'email_taken' };
		throw err;
	}

	if (inserted.meta.changes !== 1) return { ok: false, reason: 'invalid_invite' };
	return { ok: true, userId, coupleId: couple.id };
}

/** Renvoie l'id de l'utilisateur si l'email et le mot de passe correspondent. */
export async function authenticate(db: Db, email: string, password: string) {
	const [user] = await db
		.select({ id: users.id, passwordHash: users.passwordHash })
		.from(users)
		.where(eq(users.email, email));

	if (!user) {
		// Même coût de calcul qu'un vrai essai : la réponse ne révèle pas si l'email existe.
		await verifyPassword(password, await getDummyPasswordHash());
		return null;
	}
	return (await verifyPassword(password, user.passwordHash)) ? user.id : null;
}

/** Informations sur l'espace du couple : membres et code d'invitation s'il est encore ouvert. */
export async function getCouple(db: Db, coupleId: string) {
	const [couple] = await db
		.select({ inviteCode: couples.inviteCode })
		.from(couples)
		.where(eq(couples.id, coupleId));
	const members = await db
		.select({ id: users.id, displayName: users.displayName })
		.from(users)
		.where(eq(users.coupleId, coupleId))
		.orderBy(users.createdAt);
	return { inviteCode: couple?.inviteCode ?? null, members };
}
