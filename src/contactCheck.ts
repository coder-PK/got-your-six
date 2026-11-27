/** What someone typed into "Add to your care team", before it is saved. */
export interface ContactInput {
  name: string;
  phone: string;
  ext: string;
}

/** Letters in any language, with spaces and the punctuation real names use: . ' ’ - & , ( ) */
const NAME_PATTERN = /^[\p{L}\s.'’\-&,()]+$/u;
/** Digits with the separators people write US numbers with. No + : only US numbers for now. */
const PHONE_PATTERN = /^[\d\s().-]+$/;
const MAX_EXTENSION_DIGITS = 8;

/** A US number: 10 digits, or 11 starting with the country code 1 (like 1-800-698-2411). */
function isUsNumber(digits: string): boolean {
  return digits.length === 10 || (digits.length === 11 && digits.startsWith("1"));
}

/** One message per field: an empty string means that field is fine. */
export function checkContact(input: ContactInput): Record<keyof ContactInput, string> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const ext = input.ext.trim();
  const phoneDigits = phone.replace(/\D/g, "");

  return {
    name: !name
      ? "Add a name."
      : !NAME_PATTERN.test(name) || !/\p{L}/u.test(name)
        ? "Names can only use letters, spaces, periods, apostrophes, hyphens and &."
        : "",
    phone: !phone
      ? "Add a phone number."
      : !PHONE_PATTERN.test(phone) || !isUsNumber(phoneDigits)
        ? "That phone number doesn't look right. Use a 10-digit US number, like 217-555-0142."
        : "",
    ext:
      ext && !new RegExp(`^\\d{1,${MAX_EXTENSION_DIGITS}}$`).test(ext)
        ? "The extension can only be numbers, like 2 or 204."
        : "",
  };
}
