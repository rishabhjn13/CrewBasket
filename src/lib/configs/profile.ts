export const BIO_LIMIT = 160;

export const DEFAULT_AVATAR_URL =
  "https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y";

export const GENDER_OPTIONS = [
  { value: "", label: "Prefer not to say" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
] as const;

export type Gender = (typeof GENDER_OPTIONS)[number]["value"];

export interface PhoneCountry {
  iso: string;
  name: string;
  /** Dial code with the plus sign, e.g. "+91". */
  dial: string;
  /** Digits allowed after the dial code (trunk zero removed). */
  min: number;
  max: number;
  /** Extra shape check for markets where the first digits are known. */
  pattern?: RegExp;
  /** Placeholder, shown without the dial code. */
  example: string;
}

export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  {
    iso: "IN",
    name: "India",
    dial: "+91",
    min: 10,
    max: 10,
    pattern: /^[6-9]\d{9}$/,
    example: "98765 43210",
  },
  {
    iso: "US",
    name: "USA / Canada",
    dial: "+1",
    min: 10,
    max: 10,
    pattern: /^[2-9]\d{9}$/,
    example: "415 555 2671",
  },
  {
    iso: "GB",
    name: "UK",
    dial: "+44",
    min: 9,
    max: 10,
    example: "7400 123456",
  },
  {
    iso: "AE",
    name: "UAE",
    dial: "+971",
    min: 9,
    max: 9,
    example: "50 123 4567",
  },
  {
    iso: "SA",
    name: "Saudi Arabia",
    dial: "+966",
    min: 9,
    max: 9,
    example: "50 123 4567",
  },
  {
    iso: "SG",
    name: "Singapore",
    dial: "+65",
    min: 8,
    max: 8,
    example: "8123 4567",
  },
  {
    iso: "AU",
    name: "Australia",
    dial: "+61",
    min: 9,
    max: 9,
    example: "412 345 678",
  },
  {
    iso: "NP",
    name: "Nepal",
    dial: "+977",
    min: 10,
    max: 10,
    example: "9841 234567",
  },
  {
    iso: "BD",
    name: "Bangladesh",
    dial: "+880",
    min: 10,
    max: 10,
    example: "1712 345678",
  },
  {
    iso: "LK",
    name: "Sri Lanka",
    dial: "+94",
    min: 9,
    max: 9,
    example: "71 234 5678",
  },
  {
    iso: "PK",
    name: "Pakistan",
    dial: "+92",
    min: 10,
    max: 10,
    example: "301 2345678",
  },
  {
    iso: "DE",
    name: "Germany",
    dial: "+49",
    min: 10,
    max: 11,
    example: "1512 3456789",
  },
  {
    iso: "FR",
    name: "France",
    dial: "+33",
    min: 9,
    max: 9,
    example: "6 12 34 56 78",
  },
  {
    iso: "MY",
    name: "Malaysia",
    dial: "+60",
    min: 9,
    max: 10,
    example: "12 345 6789",
  },
  {
    iso: "JP",
    name: "Japan",
    dial: "+81",
    min: 10,
    max: 10,
    example: "90 1234 5678",
  },
];

export const DEFAULT_COUNTRY: PhoneCountry = PHONE_COUNTRIES[0];

/** Select value for "Other": the user types the full international number. */
export const OTHER_DIAL = "";

/** E.164 allows at most 15 digits including the country code. */
const MAX_INTERNATIONAL_DIGITS = 15;
const MIN_INTERNATIONAL_DIGITS = 8;

const COUNTRIES_LONGEST_DIAL_FIRST = [...PHONE_COUNTRIES].sort(
  (a, b) => b.dial.length - a.dial.length,
);

export function findCountry(dial: string): PhoneCountry | undefined {
  return PHONE_COUNTRIES.find((country) => country.dial === dial);
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Cleans the part of a number that follows the dial code: drops a repeated
 * India country code ("91" + 10 digits), drops trunk zeros ("07400..." -> "7400...")
 * and cuts the number to the longest length the country allows.
 */
export function normalizeNational(dial: string, digits: string): string {
  let national = digits;

  if (dial === "+91" && national.length === 12 && national.startsWith("91")) {
    national = national.slice(2);
  }
  if (dial !== "+1") {
    national = national.replace(/^0+/, "");
  }

  const country = findCountry(dial);
  return national.slice(0, country ? country.max : MAX_INTERNATIONAL_DIGITS);
}

/**
 * Splits a stored or pasted number into dial code and national digits.
 *
 * - "+91 98765 43210" -> { dial: "+91", national: "9876543210" }
 * - "9876543210" (older records, no code) -> assumed India
 * - "+4915123456789" (country not in the list) -> { dial: OTHER_DIAL, national: "4915123456789" }
 */
export function splitPhone(value: string): { dial: string; national: string } {
  const trimmed = value.trim();
  if (!trimmed) return { dial: DEFAULT_COUNTRY.dial, national: "" };

  const digits = digitsOnly(trimmed);

  if (trimmed.startsWith("+") || trimmed.startsWith("00")) {
    const international = trimmed.startsWith("00") ? digits.slice(2) : digits;
    const country = COUNTRIES_LONGEST_DIAL_FIRST.find((candidate) =>
      international.startsWith(candidate.dial.slice(1)),
    );

    if (country) {
      return {
        dial: country.dial,
        national: normalizeNational(
          country.dial,
          international.slice(country.dial.length - 1),
        ),
      };
    }
    return {
      dial: OTHER_DIAL,
      national: international.slice(0, MAX_INTERNATIONAL_DIGITS),
    };
  }

  return {
    dial: DEFAULT_COUNTRY.dial,
    national: normalizeNational(DEFAULT_COUNTRY.dial, digits),
  };
}

/** Builds the stored value, or '' when there are no digits. */
export function joinPhone(dial: string, national: string): string {
  const digits = digitsOnly(national);
  if (!digits) return "";
  return dial ? `${dial}${digits}` : `+${digits}`;
}

/** Human readable form of a stored number, e.g. "+91 9876543210". */
export function formatPhone(value: string): string {
  const { dial, national } = splitPhone(value);
  if (!national) return "";
  return dial ? `${dial} ${national}` : `+${national}`;
}

/** Returns an error message, or '' when the value is empty or acceptable. */
export function validatePhone(value: string): string {
  if (!value.trim()) return "";

  const { dial, national } = splitPhone(value);

  if (dial === OTHER_DIAL) {
    const valid =
      national.length >= MIN_INTERNATIONAL_DIGITS &&
      national.length <= MAX_INTERNATIONAL_DIGITS;
    return valid
      ? ""
      : "Enter the full number with country code, e.g. +49 151 23456789.";
  }

  const country = findCountry(dial);
  if (!country) return "Choose a country code.";

  const validLength =
    national.length >= country.min && national.length <= country.max;
  const validShape = !country.pattern || country.pattern.test(national);
  if (validLength && validShape) return "";

  if (country.iso === "IN") {
    return "Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.";
  }

  const digits =
    country.min === country.max
      ? `${country.min}`
      : `${country.min}-${country.max}`;
  return `Enter a valid ${country.name} number (${digits} digits after ${country.dial}).`;
}
