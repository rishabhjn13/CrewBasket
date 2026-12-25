"use client";

import "@/services/aws/cognito";
import {
  signUp,
  confirmSignUp,
  resendSignUpCode,
  signIn,
  signOut,
  resetPassword,
  confirmResetPassword,
  updatePassword,
  signInWithRedirect,
  getCurrentUser,
  fetchUserAttributes,
  autoSignIn,
} from "aws-amplify/auth";
import type { SignupPayload } from "@/types/auth";

export const signUpWithEmail = async (payload: SignupPayload) => {
  const {
    fullName,
    email,
    password,
    mobileNumber,
    referralCode,
    whatsappNotifications,
  } = payload;

  return signUp({
    username: email,
    password,
    options: {
      userAttributes: {
        email,
        name: fullName,
        gender: "Rather not say",
        preferred_username: email,
        zoneinfo:
          Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
        phone_number: mobileNumber || "+910000000000",
      },
      clientMetadata: {
        mobileNumber: mobileNumber ?? "",
        referralCode: referralCode ?? "",
        whatsappNotifications: String(whatsappNotifications),
      },
      autoSignIn: true,
    },
  });
};

export const confirmSignUpAndSignIn = async (
  email: string,
  confirmationCode: string,
) => {
  await confirmSignUp({ username: email, confirmationCode });
  try {
    await autoSignIn();
  } catch {
    // Fallback to manual signIn if autoS ignIn window expired
  }
  return getCurrentUser();
};

export const resendVerificationCode = (email: string) =>
  resendSignUpCode({ username: email });

export const signInWithEmail = (email: string, password: string) =>
  signIn({ username: email, password });

export const signInWithGoogle = () =>
  signInWithRedirect({ provider: "Google" });

export const logout = () => signOut();

export const sendPasswordReset = (email: string) =>
  resetPassword({ username: email });

export const confirmPasswordReset = (
  email: string,
  confirmationCode: string,
  newPassword: string,
) =>
  confirmResetPassword({
    username: email,
    confirmationCode,
    newPassword,
  });

export const changePassword = (currentPassword: string, newPassword: string) =>
  updatePassword({ oldPassword: currentPassword, newPassword });

export const hasPasswordProvider = async (): Promise<boolean> => {
  try {
    const attributes = await fetchUserAttributes();
    return !attributes.identities;
  } catch {
    return false;
  }
};
