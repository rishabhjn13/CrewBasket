import "@/services/aws/cognito";
import {
  getCurrentUser,
  fetchUserAttributes,
  fetchAuthSession,
} from "aws-amplify/auth";
import { Hub } from "aws-amplify/utils";
import { create } from "zustand";
import type { Gender } from "@/lib/configs/profile";

export type { Gender };
export interface User {
  uid: string;
  email: string | null;
  fullName?: string;
  displayName?: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  photoURL?: string;
  gender?: Gender;
  city?: string;
  bio?: string;
  provider?: string;
  referralCode?: string;
  whatsappNotifications?: boolean;
  createdAt?: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  setUser: (user) => set({ user }),
  setLoading: (loading) => set({ loading }),
  clearAuth: () => set({ user: null }),
}));

const hydrateUserSession = async () => {
  const { setUser, setLoading } = useAuthStore.getState();

  try {
    const [{ userId }, attributes, session] = await Promise.all([
      getCurrentUser(),
      fetchUserAttributes(),
      fetchAuthSession(),
    ]);

    let profileData: Record<string, unknown> = {};
    const idToken = session.tokens?.idToken?.toString();

    if (idToken && userId) {
      const res = await fetch(
        `/api/profile?uid=${encodeURIComponent(userId)}`,
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      if (res.ok) {
        const data = await res.json();
        profileData = data.profile ?? {};
      }
    }

    setUser({
      uid: userId,
      email: (profileData.email as string) ?? attributes.email ?? null,
      fullName: (profileData.fullName as string) ?? undefined,
      displayName:
        (profileData.displayName as string) ?? attributes.name ?? undefined,
      phoneNumber:
        (profileData.phoneNumber as string) ??
        attributes.phone_number ??
        undefined,
      photoURL:
        (profileData.photoURL as string) ?? attributes.picture ?? undefined,
      dateOfBirth: (profileData.dateOfBirth as string) ?? undefined,
      city: (profileData.city as string) ?? undefined,
      bio: (profileData.bio as string) ?? undefined,
      gender: (profileData.gender as Gender) ?? undefined,
      provider: (profileData.provider as string) ?? undefined,
      referralCode: (profileData.referralCode as string) ?? undefined,
      whatsappNotifications:
        (profileData.whatsappNotifications as boolean) ?? undefined,
      createdAt: (profileData.createdAt as string) ?? undefined,
    });
  } catch {
    setUser(null);
  } finally {
    setLoading(false);
  }
};

export const initializeAuth = () => {
  // Hydrate initial session on page load
  void hydrateUserSession();

  // Listen for subsequent Cognito sign-in and sign-out events
  const unsubscribe = Hub.listen("auth", ({ payload }) => {
    switch (payload.event) {
      case "signedIn":
        void hydrateUserSession();
        break;
      case "signedOut":
        useAuthStore.getState().setUser(null);
        useAuthStore.getState().setLoading(false);
        break;
    }
  });

  return unsubscribe;
};
