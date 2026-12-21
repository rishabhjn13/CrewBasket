import { beforeEach, describe, expect, it, vi } from "vitest";

const { confirmMock, resendMock } = vi.hoisted(() => ({
  confirmMock: vi.fn(),
  resendMock: vi.fn(),
}));

vi.mock("@/services/aws/auth", () => ({
  confirmSignUpAndSignIn: confirmMock,
  resendVerificationCode: resendMock,
}));

import {
  EmailCodeError,
  sendEmailCode,
  verifyEmailCode,
} from "./emailVerification";

async function catchError(promise: Promise<unknown>): Promise<EmailCodeError> {
  try {
    await promise;
  } catch (error) {
    return error as EmailCodeError;
  }
  throw new Error("Expected the promise to reject");
}

const cognitoError = (name: string) => Object.assign(new Error(name), { name });

describe("emailVerification service (AWS Cognito)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("sendEmailCode", () => {
    it("calls resendVerificationCode with the email", async () => {
      resendMock.mockResolvedValue(undefined);

      await expect(sendEmailCode("a@b.com")).resolves.toBeUndefined();
      expect(resendMock).toHaveBeenCalledWith("a@b.com");
    });

    it("maps LimitExceededException and TooManyRequestsException to rate-limited", async () => {
      resendMock.mockRejectedValueOnce(cognitoError("LimitExceededException"));
      const caught1 = await catchError(sendEmailCode("a@b.com"));
      expect(caught1.code).toBe("rate-limited");

      resendMock.mockRejectedValueOnce(
        cognitoError("TooManyRequestsException"),
      );
      const caught2 = await catchError(sendEmailCode("a@b.com"));
      expect(caught2.code).toBe("rate-limited");
    });
  });

  describe("verifyEmailCode", () => {
    it("calls confirmSignUpAndSignIn with the email and code", async () => {
      confirmMock.mockResolvedValue({ userId: "u-1" });

      await expect(
        verifyEmailCode("a@b.com", "123456"),
      ).resolves.toBeUndefined();
      expect(confirmMock).toHaveBeenCalledWith("a@b.com", "123456");
    });

    it.each([
      ["CodeMismatchException", "invalid-code"],
      ["ExpiredCodeException", "expired-code"],
      ["LimitExceededException", "too-many-attempts"],
      ["TooManyRequestsException", "rate-limited"],
      ["NetworkError", "network"],
    ])("maps Cognito %s to %s", async (cognitoName, expectedCode) => {
      confirmMock.mockRejectedValue(cognitoError(cognitoName));

      const caught = await catchError(verifyEmailCode("a@b.com", "123456"));

      expect(caught).toBeInstanceOf(EmailCodeError);
      expect(caught.code).toBe(expectedCode);
    });

    it("treats an unrecognised error as unknown", async () => {
      confirmMock.mockRejectedValue(new Error("boom"));

      const caught = await catchError(verifyEmailCode("a@b.com", "123456"));

      expect(caught.code).toBe("unknown");
    });
  });

  describe("EmailCodeError", () => {
    it("carries its code and a readable name", () => {
      const error = new EmailCodeError("expired-code");

      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("EmailCodeError");
      expect(error.code).toBe("expired-code");
      expect(error.message).toBe("expired-code");
    });
  });
});
