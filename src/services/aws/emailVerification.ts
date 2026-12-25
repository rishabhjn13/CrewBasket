"use client";

import "@/services/aws/cognito";
import {
  confirmSignUpAndSignIn,
  resendVerificationCode,
} from "@/services/aws/auth";

export type EmailCodeErrorCode =
  | "invalid-code"
  | "expired-code"
  | "too-many-attempts"
  | "rate-limited"
  | "network"
  | "unknown";

export class EmailCodeError extends Error {
  code: EmailCodeErrorCode;

  constructor(code: EmailCodeErrorCode) {
    super(code);
    this.name = "EmailCodeError";
    this.code = code;
  }
}

function mapCognitoCodeError(error: unknown): EmailCodeErrorCode {
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name: unknown }).name)
      : "";

  switch (name) {
    case "CodeMismatchException":
      return "invalid-code";
    case "ExpiredCodeException":
      return "expired-code";
    case "LimitExceededException":
      return "too-many-attempts";
    case "TooManyRequestsException":
      return "rate-limited";
    case "NetworkError":
      return "network";
    default:
      return "unknown";
  }
}

export async function verifyEmailCode(
  email: string,
  code: string,
): Promise<void> {
  try {
    await confirmSignUpAndSignIn(email, code);
  } catch (error) {
    throw new EmailCodeError(mapCognitoCodeError(error));
  }
}

export async function sendEmailCode(email: string): Promise<void> {
  try {
    await resendVerificationCode(email);
  } catch (error) {
    const rawCode = mapCognitoCodeError(error);
    const codeName: EmailCodeErrorCode =
      rawCode === "too-many-attempts" ? "rate-limited" : rawCode;
    throw new EmailCodeError(codeName);
  }
}
