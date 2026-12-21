import { db } from "@/services/firebase/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { BasketItem } from "@/types/basket";

export async function fetchUserBasket(userId: string): Promise<BasketItem[]> {
  if (!userId) return [];
  try {
    const basketRef = doc(db, "user_baskets", userId);
    const snapshot = await getDoc(basketRef);
    if (snapshot.exists()) {
      return snapshot.data().items || [];
    }
    return [];
  } catch (error) {
    console.error("[BasketService] Failed to fetch basket:", error);
    return [];
  }
}

export async function saveUserBasket(
  userId: string,
  items: BasketItem[],
): Promise<void> {
  if (!userId) return;  
  try {
    const basketRef = doc(db, "user_baskets", userId);
    await setDoc(
      basketRef,
      { items, updatedAt: new Date().toISOString() },
      { merge: true },
    );
  } catch (error) {
    console.error("[BasketService] Failed to save basket:", error);
  }
}
