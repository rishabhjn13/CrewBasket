import { describe, expect, it } from "vitest";
import type { SignupFormValues } from "@/types/auth";
import {
  EMAIL_PATTERN,
  INDIAN_MOBILE_PATTERN,
  PERSON_NAME_PATTERN,
  REFERRAL_CODE_PATTERN,
} from "./patterns";
import {
  ALL_SIGNUP_FIELDS_TOUCHED,
  SIGNUP_FIELD_ORDER,
  validateSignupField,
  validateSignupForm,
} from "./signup";

const validValues: SignupFormValues = {
  fullName: "Rishabh Jain",
  email: "rishabh@example.com",
  password: "Password123",
  mobileNumber: "9876543210",
  referralCode: "REF-2026",
};

describe("validation patterns", () => {
  it("matches valid person names including unicode, spaces, dots, apostrophes, and hyphens", () => {
    expect(PERSON_NAME_PATTERN.test("Rishabh Jain")).toBe(true);
    expect(PERSON_NAME_PATTERN.test("J. O'Connor-Ali")).toBe(true);
    expect(PERSON_NAME_PATTERN.test("Álvaro")).toBe(true);
    expect(PERSON_NAME_PATTERN.test("Rishabh123")).toBe(false);
    expect(PERSON_NAME_PATTERN.test("123Name")).toBe(false);
  });

  it("validates email, Indian mobile, and referral code patterns", () => {
    expect(EMAIL_PATTERN.test("user@domain.in")).toBe(true);
    expect(EMAIL_PATTERN.test("bad-email@domain")).toBe(false);

    expect(INDIAN_MOBILE_PATTERN.test("9876543210")).toBe(true);
    expect(INDIAN_MOBILE_PATTERN.test("5876543210")).toBe(false);
    expect(INDIAN_MOBILE_PATTERN.test("987654321")).toBe(false);

    expect(REFERRAL_CODE_PATTERN.test("ABCD")).toBe(true);
    expect(REFERRAL_CODE_PATTERN.test("REF_2026")).toBe(false);
  });
});

describe("signup field & form validation", () => {
  it("validates fullName length, trimming, and character constraints", () => {
    expect(validateSignupField("fullName", "   ", true)).toBe(
      "Please enter your full name.",
    );
    expect(validateSignupField("fullName", "A", true)).toBe(
      "Name must be at least 2 characters.",
    );
    expect(validateSignupField("fullName", "  A  ", true)).toBe(
      "Name must be at least 2 characters.",
    );
    expect(validateSignupField("fullName", "a".repeat(61), true)).toBe(
      "Name must be 60 characters or fewer.",
    );
    expect(validateSignupField("fullName", "Rishabh@1", true)).toBe(
      "Name can only contain letters, spaces, . ' and -.",
    );
    expect(validateSignupField("fullName", "  Rishabh Jain  ", true)).toBe("");
  });

  it("validates email presence, length, and format", () => {
    expect(validateSignupField("email", "", true)).toBe(
      "Please enter your email address.",
    );
    expect(validateSignupField("email", `${"a".repeat(250)}@b.in`, true)).toBe(
      "Email address is too long.",
    );
    expect(validateSignupField("email", "not-an-email", true)).toBe(
      "Enter a valid email like name@example.com.",
    );
    expect(validateSignupField("email", "  rishabh@example.com  ", true)).toBe(
      "",
    );
  });

  it("validates password without trimming and enforces uppercase, lowercase, and digit", () => {
    expect(validateSignupField("password", "", true)).toBe(
      "Please create a password.",
    );
    expect(validateSignupField("password", "        ", true)).toBe(
      "Password must include at least one uppercase letter.",
    );
    expect(validateSignupField("password", "Abc1234", true)).toBe(
      "Password must be at least 8 characters.",
    );
    expect(validateSignupField("password", "a".repeat(129), true)).toBe(
      "Password must be 128 characters or fewer.",
    );
    expect(validateSignupField("password", "onlyletters", true)).toBe(
      "Password must include at least one uppercase letter.",
    );
    expect(validateSignupField("password", "12345678", true)).toBe(
      "Password must include at least one uppercase letter.",
    );
    expect(validateSignupField("password", "Pass 1234", true)).toBe("");
  });

  it("validates optional mobileNumber rules in order", () => {
    expect(validateSignupField("mobileNumber", "   ", true)).toBe("");
    expect(validateSignupField("mobileNumber", "98765abc10", true)).toBe(
      "Mobile number can only contain digits.",
    );
    expect(validateSignupField("mobileNumber", "98765", true)).toBe(
      "Mobile number must be exactly 10 digits.",
    );
    expect(validateSignupField("mobileNumber", "1234567890", true)).toBe(
      "Enter a valid Indian mobile number (starts with 6-9).",
    );
    expect(validateSignupField("mobileNumber", "  9876543210  ", true)).toBe(
      "",
    );
  });

  it("respects referralEnabled and empty optional referralCode", () => {
    expect(validateSignupField("referralCode", "bad!", false)).toBe("");
    expect(validateSignupField("referralCode", "", true)).toBe("");
    expect(validateSignupField("referralCode", "bad!", true)).toBe(
      "Referral code should be 4-20 letters, numbers or hyphens.",
    );
    expect(validateSignupField("referralCode", "  SAVE20  ", true)).toBe("");
  });

  it("returns empty errors for valid form values and collects field errors when invalid", () => {
    expect(validateSignupForm(validValues, true)).toEqual({});

    const errors = validateSignupForm(
      {
        fullName: "",
        email: "bad",
        password: "short",
        mobileNumber: "123",
        referralCode: "bad!",
      },
      true,
    );

    expect(Object.keys(errors)).toEqual(SIGNUP_FIELD_ORDER);
    expect(errors.fullName).toBe("Please enter your full name.");
    expect(errors.email).toBe("Enter a valid email like name@example.com.");
    expect(errors.password).toBe("Password must be at least 8 characters.");
    expect(errors.mobileNumber).toBe(
      "Mobile number must be exactly 10 digits.",
    );
    expect(errors.referralCode).toBe(
      "Referral code should be 4-20 letters, numbers or hyphens.",
    );
    expect(ALL_SIGNUP_FIELDS_TOUCHED).toEqual({
      fullName: true,
      email: true,
      password: true,
      mobileNumber: true,
      referralCode: true,
    });
  });
});

