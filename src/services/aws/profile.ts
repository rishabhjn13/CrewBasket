import { useAuthStore } from "@/store/useAuthStore";
import type { Gender } from "@/lib/configs/profile";

export type ProfileUpdate = {
  bio?: string;
  city?: string;
  createdAt?: string;
  dateOfBirth?: string;
  displayName?: string;
  email?: string;
  fullName?: string;
  gender?: Gender;
  phoneNumber?: string;
  photoURL?: string;
  provider?: string;
  referralCode?: string;
  whatsappNotifications?: boolean;
};

export const updateProfile = async (profileData: ProfileUpdate) => {
  const { user, setUser } = useAuthStore.getState();
  if (!user) throw new Error("No authenticated user found.");

  const changes = Object.fromEntries(
    Object.entries(profileData).filter(([, value]) => value !== undefined),
  ) as ProfileUpdate;

  const entries = Object.entries(changes);
  if (entries.length === 0) {
    return { success: true };
  }

  try {
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        uid: user.uid,
        ...changes,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data?.success === false) {
      return {
        success: false,
        error: data?.error || `Request failed with status ${response.status}`,
      };
    }

    setUser({ ...user, ...changes });
    return { success: true };
  } catch (error) {
    console.error("Error updating profile:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
};
