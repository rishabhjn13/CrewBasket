import { beforeEach, describe, expect, it, vi } from "vitest";

const { docMock, setDocMock, setUserMock, authStoreState } = vi.hoisted(() => ({
  docMock: vi.fn(() => "mock-profile-doc-ref"),
  setDocMock: vi.fn(),
  setUserMock: vi.fn(),
  authStoreState: {
    user: { uid: "user-1", displayName: "Rishabh", city: "Delhi" } as Record<
      string,
      unknown
    > | null,
    setUser: vi.fn(),
  },
}));

authStoreState.setUser = setUserMock;

vi.mock("firebase/firestore", () => ({
  doc: docMock,
  setDoc: setDocMock,
}));

vi.mock("@/services/firebase/firebase", () => ({
  db: {},
}));

vi.mock("@/store/useAuthStore", () => ({
  useAuthStore: {
    getState: () => authStoreState,
  },
}));

import { updateProfile } from "./profile";

describe("profile service - updateProfile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setDocMock.mockReset();
    setUserMock.mockReset();
    authStoreState.user = {
      uid: "user-1",
      displayName: "Rishabh",
      city: "Delhi",
    };
  });

  it("throws when there is no authenticated user", async () => {
    authStoreState.user = null;

    await expect(updateProfile({ city: "Mumbai" })).rejects.toThrow(
      "No authenticated user found.",
    );
    expect(setDocMock).not.toHaveBeenCalled();
    expect(setUserMock).not.toHaveBeenCalled();
  });

  it("strips undefined fields, merges into Firestore, and syncs auth store", async () => {
    setDocMock.mockResolvedValueOnce(undefined);

    const result = await updateProfile({
      displayName: "Rishabh Jain",
      city: undefined,
      bio: "Building full-stack apps",
    });

    expect(result).toEqual({ success: true });
    expect(docMock).toHaveBeenCalledWith({}, "user_information", "user-1");
    expect(setDocMock).toHaveBeenCalledWith(
      "mock-profile-doc-ref",
      {
        displayName: "Rishabh Jain",
        bio: "Building full-stack apps",
      },
      { merge: true },
    );
    expect("city" in setDocMock.mock.calls[0][1]).toBe(false);
    expect(setUserMock).toHaveBeenCalledWith({
      uid: "user-1",
      displayName: "Rishabh Jain",
      city: "Delhi",
      bio: "Building full-stack apps",
    });
  });

  it("returns { success: false, error } without throwing when Firestore fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    setDocMock.mockRejectedValueOnce(new Error("Permission denied"));

    const result = await updateProfile({ displayName: "New Name" });

    expect(result).toEqual({ success: false, error: "Permission denied" });
    expect(setUserMock).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });
});
