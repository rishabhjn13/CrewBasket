import { describe, expect, it } from "vitest";
import type { SignupFormValues } from "@/types/auth";
import { buildSignupPayload, EMPTY_SIGNUP_VALUES } from "./signup";

describe("EMPTY_SIGNUP_VALUES", () => {
  it("initializes all form fields to empty strings", () => {
    expect(EMPTY_SIGNUP_VALUES).toEqual({
      fullName: "",
      email: "",
      password: "",
      mobileNumber: "",
      referralCode: "",
    });
  });
});

describe("buildSignupPayload", () => {
  const baseValues: SignupFormValues = {
    fullName: "  Rishabh Jain  ",
    email: "  Rishabh.Jain@Example.COM  ",
    password: "  Secret Pass 123 ",
    mobileNumber: "  9876543210  ",
    referralCode: "  ref-2026  ",
  };

  it("normalizes trimmed fields, lowercases email, uppercases referral, and preserves password", () => {
    const payload = buildSignupPayload(baseValues, {
      referralEnabled: true,
      whatsappConsent: true,
    });

    expect(payload).toEqual({
      fullName: "Rishabh Jain",
      email: "rishabh.jain@example.com",
      password: "  Secret Pass 123 ",
      mobileNumber: "9876543210",
      referralCode: "REF-2026",
      whatsappNotifications: true,
    });
  });

  it("converts blank mobileNumber and referralCode to null", () => {
    const payload = buildSignupPayload(
      {
        ...EMPTY_SIGNUP_VALUES,
        fullName: "Rishabh",
        email: "rishabh@example.com",
        password: "Password1",
        mobileNumber: "   ",
        referralCode: "  ",
      },
      {
        referralEnabled: true,
        whatsappConsent: true,
      },
    );

    expect(payload.mobileNumber).toBeNull();
    expect(payload.referralCode).toBeNull();
    expect(payload.whatsappNotifications).toBe(false);
  });

  it("sets referralCode to null when referralEnabled is false", () => {
    const payload = buildSignupPayload(baseValues, {
      referralEnabled: false,
      whatsappConsent: false,
    });

    expect(payload.referralCode).toBeNull();
    expect(payload.whatsappNotifications).toBe(false);
  });

  it("disables whatsappNotifications when whatsappConsent is true but no mobile number is provided", () => {
    const payload = buildSignupPayload(
      {
        ...baseValues,
        mobileNumber: "",
      },
      {
        referralEnabled: true,
        whatsappConsent: true,
      },
    );

    expect(payload.mobileNumber).toBeNull();
    expect(payload.whatsappNotifications).toBe(false);
  });
});
