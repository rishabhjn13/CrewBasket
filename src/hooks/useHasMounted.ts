import { useSyncExternalStore } from "react";

/**
 * True only after the first client render. Use it to avoid hydration
 * mismatches / empty-state flashes when reading persisted stores
 * (basket, address book) that rehydrate from localStorage.
 */
const subscribe = () => () => {};
export function useHasMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
