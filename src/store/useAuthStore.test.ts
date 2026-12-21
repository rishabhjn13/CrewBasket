import { beforeEach, describe, expect, it, vi } from "vitest";

type HubAuthCallback = (data: { payload: { event: string } }) => void;

const {
  getCurrentUserMock,
  fetchUserAttributesMock,
  fetchAuthSessionMock,
  hubListenMock,
} = vi.hoisted(() => ({
  getCurrentUserMock: vi.fn(),
  fetchUserAttributesMock: vi.fn(),
  fetchAuthSessionMock: vi.fn(),
  hubListenMock: vi.fn<(channel: string, cb: HubAuthCallback) => () => void>(
    () => vi.fn(),
  ),
}));

vi.mock("@/services/aws/cognito", () => ({}));

vi.mock("aws-amplify/auth", () => ({
  getCurrentUser: getCurrentUserMock,
  fetchUserAttributes: fetchUserAttributesMock,
  fetchAuthSession: fetchAuthSessionMock,
}));

vi.mock("aws-amplify/utils", () => ({
  Hub: {
    listen: hubListenMock,
  },
}));

import { initializeAuth, useAuthStore } from "./useAuthStore";

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("useAuthStore (AWS Cognito & DynamoDB profile)", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    useAuthStore.setState({ user: null, loading: true });
  });

  it("updates user, loading, and clears auth state", () => {
    const store = useAuthStore.getState();

    store.setUser({
      uid: "u1",
      email: "test@example.com",
      fullName: "Rishabh Jain",
      displayName: "Rishabh",
    });
    store.setLoading(false);
    expect(useAuthStore.getState().user?.uid).toBe("u1");
    expect(useAuthStore.getState().user?.fullName).toBe("Rishabh Jain");
    expect(useAuthStore.getState().loading).toBe(false);

    store.clearAuth();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("hydrates full user profile from Cognito and /api/profile with uid query param", async () => {
    getCurrentUserMock.mockResolvedValue({ userId: "u1" });
    fetchUserAttributesMock.mockResolvedValue({
      email: "auth@example.com",
      name: "Auth Name",
      phone_number: "+919876543210",
      picture: "https://example.com/cognito.png",
    });
    fetchAuthSessionMock.mockResolvedValue({
      tokens: { idToken: { toString: () => "mock-id-token" } },
    });
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        profile: {
          email: "profile@example.com",
          fullName: "Rishabh Jain",
          displayName: "Rishabh",
          city: "New Delhi",
          bio: "Full-stack builder",
          gender: "male",
          provider: "google",
          referralCode: "REF123",
          whatsappNotifications: true,
          createdAt: "2026-01-10T00:00:00.000Z",
        },
      }),
    });

    initializeAuth();
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith("/api/profile?uid=u1", {
      headers: { Authorization: "Bearer mock-id-token" },
    });
    expect(useAuthStore.getState().user).toEqual({
      uid: "u1",
      email: "profile@example.com",
      fullName: "Rishabh Jain",
      displayName: "Rishabh",
      phoneNumber: "+919876543210",
      photoURL: "https://example.com/cognito.png",
      dateOfBirth: undefined,
      city: "New Delhi",
      bio: "Full-stack builder",
      gender: "male",
      provider: "google",
      referralCode: "REF123",
      whatsappNotifications: true,
      createdAt: "2026-01-10T00:00:00.000Z",
    });
    expect(useAuthStore.getState().loading).toBe(false);
  });

  it("falls back to Cognito attributes when /api/profile returns non-ok", async () => {
    getCurrentUserMock.mockResolvedValue({ userId: "u1" });
    fetchUserAttributesMock.mockResolvedValue({
      email: "auth@example.com",
      name: "Auth Name",
    });
    fetchAuthSessionMock.mockResolvedValue({
      tokens: { idToken: { toString: () => "mock-id-token" } },
    });
    fetchMock.mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({}),
    });

    initializeAuth();
    await flushPromises();

    expect(useAuthStore.getState().user).toEqual({
      uid: "u1",
      email: "auth@example.com",
      fullName: undefined,
      displayName: "Auth Name",
      phoneNumber: undefined,
      photoURL: undefined,
      dateOfBirth: undefined,
      city: undefined,
      bio: undefined,
      gender: undefined,
      provider: undefined,
      referralCode: undefined,
      whatsappNotifications: undefined,
      createdAt: undefined,
    });
    expect(useAuthStore.getState().loading).toBe(false);
  });

  it("re-hydrates when Hub emits signedIn and resets when signedOut", async () => {
    let hubCallback: HubAuthCallback | undefined;
    hubListenMock.mockImplementation((_channel, cb) => {
      hubCallback = cb;
      return vi.fn();
    });

    getCurrentUserMock.mockRejectedValueOnce(new Error("Not authenticated"));

    initializeAuth();
    await flushPromises();
    expect(useAuthStore.getState().user).toBeNull();

    getCurrentUserMock.mockResolvedValueOnce({ userId: "u2" });
    fetchUserAttributesMock.mockResolvedValueOnce({
      email: "u2@example.com",
      name: "User Two",
    });
    fetchAuthSessionMock.mockResolvedValueOnce({
      tokens: { idToken: { toString: () => "token-u2" } },
    });
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ profile: { city: "Mumbai" } }),
    });

    hubCallback?.({ payload: { event: "signedIn" } });
    await flushPromises();

    expect(fetchMock).toHaveBeenLastCalledWith("/api/profile?uid=u2", {
      headers: { Authorization: "Bearer token-u2" },
    });
    expect(useAuthStore.getState().user?.uid).toBe("u2");
    expect(useAuthStore.getState().user?.city).toBe("Mumbai");

    hubCallback?.({ payload: { event: "signedOut" } });
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().loading).toBe(false);
  });
});
