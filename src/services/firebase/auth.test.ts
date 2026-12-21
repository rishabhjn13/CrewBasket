import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createUserWithEmailAndPasswordMock,
  updateProfileMock,
  docMock,
  setDocMock,
  serverTimestampMock,
  deleteUserMock,
} = vi.hoisted(() => ({
  createUserWithEmailAndPasswordMock: vi.fn(),
  updateProfileMock: vi.fn(),
  docMock: vi.fn(() => "mock-user-doc-ref"),
  setDocMock: vi.fn(),
  serverTimestampMock: vi.fn(() => "mock-timestamp"),
  deleteUserMock: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: createUserWithEmailAndPasswordMock,
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  updateProfile: updateProfileMock,
  GoogleAuthProvider: vi.fn(),
  signInWithPopup: vi.fn(),
  setPersistence: vi.fn(),
  browserLocalPersistence: "LOCAL",
  browserSessionPersistence: "SESSION",
  getAdditionalUserInfo: vi.fn(),
  EmailAuthProvider: { credential: vi.fn() },
  reauthenticateWithCredential: vi.fn(),
  updatePassword: vi.fn()
}));

vi.mock("firebase/firestore", () => ({
  doc: docMock,
  setDoc: setDocMock,
  serverTimestamp: serverTimestampMock,
}));

vi.mock("@/services/firebase/firebase", () => ({
  auth: { currentUser: null },
  db: {},
}));

import { signUpWithEmail } from "./auth";

describe("auth service - signUpWithEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateProfileMock.mockResolvedValue(undefined);
    setDocMock.mockResolvedValue(undefined);
    deleteUserMock.mockResolvedValue(undefined);
  });

  it("creates an auth user, sets displayName, and writes user_information", async () => {
    const mockCredential = {
      user: {
        uid: "user-123",
        delete: deleteUserMock,
      },
    };
    createUserWithEmailAndPasswordMock.mockResolvedValueOnce(mockCredential);

    const result = await signUpWithEmail(
      "rishabh@example.com",
      "StrongPass123",
      "Rishabh Jain",
      {
        mobileNumber: "9876543210",
        referralCode: null,
        whatsappNotifications: true,
      },
    );

    expect(result).toBe(mockCredential);
    expect(updateProfileMock).toHaveBeenCalledWith(mockCredential.user, {
      displayName: "Rishabh Jain",
    });
    expect(setDocMock).toHaveBeenCalledWith(
      "mock-user-doc-ref",
      expect.objectContaining({
        uid: "user-123",
        fullName: "Rishabh Jain",
        email: "rishabh@example.com",
        phoneNumber: "9876543210",
        referralCode: null,
        whatsappNotifications: true,
        provider: "password",
        createdAt: "mock-timestamp",
      }),
    );
    expect(deleteUserMock).not.toHaveBeenCalled();
  });

  it("rolls back the created auth user and rethrows if profile write fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("firestore write failed");
    const mockCredential = {
      user: {
        uid: "user-123",
        delete: deleteUserMock,
      },
    };
    createUserWithEmailAndPasswordMock.mockResolvedValueOnce(mockCredential);
    setDocMock.mockRejectedValueOnce(boom);

    await expect(
      signUpWithEmail("rishabh@example.com", "StrongPass123", "Rishabh Jain", {
        mobileNumber: null,
        referralCode: "REF10",
        whatsappNotifications: false,
      }),
    ).rejects.toThrow("firestore write failed");

    expect(deleteUserMock).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });
});
