import { LOCK_KEY } from "./store.js";

/**
 * An optional PIN screen. It is a privacy cover for someone glancing at an unlocked phone,
 * not encryption: the data is still stored in the browser, so it does not stop someone
 * with technical access to the device.
 */

type PinStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

interface StoredPin {
  salt: string;
  hash: string;
  iterations: number;
}

const ITERATIONS = 150_000;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export function isValidPin(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}

async function hashPin(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

function readStored(storage: PinStorage): StoredPin | null {
  try {
    const raw = storage.getItem(LOCK_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { salt, hash, iterations } = parsed as Record<string, unknown>;
    return typeof salt === "string" && typeof hash === "string" && typeof iterations === "number"
      ? { salt, hash, iterations }
      : null;
  } catch {
    return null;
  }
}

export function hasPin(storage: PinStorage = localStorage): boolean {
  return readStored(storage) !== null;
}

export async function setPin(pin: string, storage: PinStorage = localStorage): Promise<void> {
  if (!isValidPin(pin)) throw new Error("A PIN is 4 to 8 digits.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const stored: StoredPin = {
    salt: toBase64(salt),
    hash: await hashPin(pin, salt, ITERATIONS),
    iterations: ITERATIONS,
  };
  storage.setItem(LOCK_KEY, JSON.stringify(stored));
}

export async function verifyPin(pin: string, storage: PinStorage = localStorage): Promise<boolean> {
  const stored = readStored(storage);
  if (!stored) return true;
  const attempt = await hashPin(pin, fromBase64(stored.salt), stored.iterations);
  return attempt === stored.hash;
}

export function removePin(storage: PinStorage = localStorage): void {
  storage.removeItem(LOCK_KEY);
}

/** How long to make someone wait after repeated wrong PINs: none for 3 tries, then 5s doubling up to 5 minutes. */
export function lockoutMs(failures: number): number {
  if (failures < 3) return 0;
  return Math.min(5 * 60_000, 5_000 * 2 ** (failures - 3));
}
