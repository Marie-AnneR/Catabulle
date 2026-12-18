// Primitives cryptographiques basées uniquement sur Web Crypto (disponible sur Workers et Node).

const encoder = new TextEncoder();

/**
 * Workers refuse PBKDF2 au-delà de 100 000 itérations : c'est donc le maximum utilisable.
 * Le nombre d'itérations est stocké avec chaque hash, ce qui permettra de l'augmenter plus tard.
 */
export const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;
const SCHEME = 'pbkdf2-sha256';

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
	return crypto.getRandomValues(new Uint8Array(length));
}

export function toBase64(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
	const binary = atob(value);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

export function toBase64Url(bytes: Uint8Array): string {
	return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sha256Hex(value: string): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
	return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Comparaison en temps constant (pour des tableaux de même longueur). */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
	return diff === 0;
}

async function pbkdf2(
	password: string,
	salt: Uint8Array<ArrayBuffer>,
	iterations: number
): Promise<Uint8Array> {
	const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
		'deriveBits'
	]);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
		key,
		HASH_BITS
	);
	return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(SALT_BYTES);
	const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
	return [SCHEME, PBKDF2_ITERATIONS, toBase64(salt), toBase64(hash)].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [scheme, iterationsRaw, saltRaw, hashRaw] = stored.split('$');
	const iterations = Number(iterationsRaw);
	if (scheme !== SCHEME || !Number.isInteger(iterations) || !saltRaw || !hashRaw) return false;
	const expected = fromBase64(hashRaw);
	const actual = await pbkdf2(password, fromBase64(saltRaw), iterations);
	return timingSafeEqual(actual, expected);
}

/** Hash factice : sert à faire le même travail quand l'email n'existe pas (pas d'oracle temporel). */
let dummyHash: Promise<string> | undefined;
export function getDummyPasswordHash(): Promise<string> {
	dummyHash ??= hashPassword(toBase64(randomBytes(16)));
	return dummyHash;
}

// Alphabet sans caractères ambigus (pas de 0/O, 1/I/L) pour un code facile à recopier.
const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Code d'invitation de la forme `XXXX-XXXX` (~40 bits d'entropie). */
export function generateInviteCode(): string {
	const bytes = randomBytes(8);
	const chars = Array.from(bytes, (b) => INVITE_ALPHABET[b % INVITE_ALPHABET.length]);
	return `${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`;
}

/** Normalise une saisie utilisateur (minuscules, espaces, tiret oublié) vers le format stocké. */
export function normalizeInviteCode(input: string): string {
	const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
	return compact.length === 8 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact;
}
