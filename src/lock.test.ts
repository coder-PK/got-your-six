import { describe, expect, it } from "vitest";
import { hasPin, isValidPin, lockoutMs, removePin, setPin, verifyPin } from "./lock.js";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}

describe("PIN lock", () => {
  it("accepts only 4 to 8 digits", () => {
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("12345678")).toBe(true);
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("123456789")).toBe(false);
    expect(isValidPin("12a4")).toBe(false);
  });

  it("has no PIN until one is set, and unlocks freely in that case", async () => {
    const storage = fakeStorage();
    expect(hasPin(storage)).toBe(false);
    expect(await verifyPin("anything", storage)).toBe(true);
  });

  it("accepts the right PIN and rejects the wrong one", async () => {
    const storage = fakeStorage();
    await setPin("4821", storage);
    expect(hasPin(storage)).toBe(true);
    expect(await verifyPin("4821", storage)).toBe(true);
    expect(await verifyPin("4822", storage)).toBe(false);
  });

  it("never stores the PIN itself", async () => {
    const storage = fakeStorage();
    await setPin("4821", storage);
    expect([...storage.data.values()].join("")).not.toContain("4821");
  });

  it("refuses to save an invalid PIN, and removePin turns the lock off", async () => {
    const storage = fakeStorage();
    await expect(setPin("12", storage)).rejects.toThrow();
    await setPin("4821", storage);
    removePin(storage);
    expect(hasPin(storage)).toBe(false);
  });

  it("slows down repeated wrong guesses", () => {
    expect(lockoutMs(0)).toBe(0);
    expect(lockoutMs(2)).toBe(0);
    expect(lockoutMs(3)).toBe(5_000);
    expect(lockoutMs(4)).toBe(10_000);
    expect(lockoutMs(30)).toBe(300_000);
  });
});
