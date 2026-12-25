import { describe, expect, it } from "vitest";
import { getAuthErrorMessage, getErrorCode } from "./errors";

describe("getAuthErrorMessage", () => {
  it("maps known Firebase auth error codes to user-friendly messages", () => {
    expect(getAuthErrorMessage("auth/email-already-in-use")).toBe(
      "An account with this email already exists. Try logging in instead.",
    );
    expect(getAuthErrorMessage("auth/invalid-email")).toBe(
      "That email address looks invalid.",
    );
    expect(getAuthErrorMessage("auth/weak-password")).toBe(
      "Password is too weak. Use at least 8 characters with letters and numbers.",
    );
    expect(getAuthErrorMessage("auth/network-request-failed")).toBe(
      "Network error. Check your connection and try again.",
    );
    expect(getAuthErrorMessage("auth/too-many-requests")).toBe(
      "Too many attempts. Please wait a moment and try again.",
    );
    expect(getAuthErrorMessage("auth/operation-not-allowed")).toBe(
      "Email sign-up is not enabled. Please contact support.",
    );
  });

  it("returns the fallback message for unknown or empty error codes", () => {
    expect(getAuthErrorMessage("auth/internal-error")).toBe(
      "Could not create your account. Please try again.",
    );
    expect(getAuthErrorMessage("")).toBe(
      "Could not create your account. Please try again.",
    );
  });
});

describe("getErrorCode", () => {
  it("extracts code from error-like objects", () => {
    expect(getErrorCode({ code: "auth/email-already-in-use" })).toBe(
      "auth/email-already-in-use",
    );
    expect(getErrorCode(new Error("boom"))).toBe("unknown");
  });

  it("returns 'unknown' for null, undefined, or primitives", () => {
    expect(getErrorCode(null)).toBe("unknown");
    expect(getErrorCode(undefined)).toBe("unknown");
    expect(getErrorCode("auth/invalid-email")).toBe("unknown");
    expect(getErrorCode(42)).toBe("unknown");
  });
});
