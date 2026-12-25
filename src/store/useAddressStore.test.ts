import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Address, AddressInput } from "@/types/address";

const { authState, authSubscribers, fetchMock } = vi.hoisted(() => ({
  authState: { user: null as { uid: string } | null },
  authSubscribers: new Set<(state: { user: { uid: string } | null }) => void>(),
  fetchMock: vi.fn(),
}));

vi.mock("./useAuthStore", () => ({
  useAuthStore: {
    getState: () => authState,
    subscribe: (cb: (state: { user: { uid: string } | null }) => void) => {
      authSubscribers.add(cb);
      return () => authSubscribers.delete(cb);
    },
  },
}));

import {
  initAddressSync,
  selectDefaultAddress,
  useAddressStore,
} from "./useAddressStore";

const makeInput = (overrides: Partial<AddressInput> = {}): AddressInput => ({
  type: "Home",
  name: "Rishabh Jain",
  phone: "9999999999",
  addressLine1: "123 MG Road",
  city: "New Delhi",
  state: "Delhi",
  pincode: "110001",
  ...overrides,
});

const makeAddress = (id: string, isDefault = false): Address => ({
  id,
  ...makeInput({ addressLine1: `${id} MG Road` }),
  isDefault,
});

const okResponse = (body: unknown = {}) =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: async () => body,
  } as Response);

const errorResponse = (status: number, error?: string) =>
  Promise.resolve({
    ok: false,
    status,
    json: async () => (error ? { error } : {}),
  } as Response);

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("useAddressStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = { uid: "user-1" };
    authSubscribers.clear();
    fetchMock.mockImplementation(() => okResponse());
    vi.stubGlobal("fetch", fetchMock);
    useAddressStore.setState({
      addresses: [],
      loading: false,
      error: null,
    });
  });

  it("throws when committing changes while signed out", () => {
    authState.user = null;

    expect(() => useAddressStore.getState().addAddress(makeInput())).toThrow(
      "You must be signed in to manage addresses",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("makes the first address default and keeps only one default on add or setDefault", () => {
    const store = useAddressStore.getState();

    const firstId = store.addAddress(makeInput({ type: "Home" }));
    const secondId = store.addAddress(
      makeInput({
        type: "Work",
        addressLine1: "2 Office Lane",
        isDefault: true,
      }),
    );

    const afterAdds = useAddressStore.getState().addresses;
    expect(afterAdds.find((a) => a.id === firstId)?.isDefault).toBe(false);
    expect(afterAdds.find((a) => a.id === secondId)?.isDefault).toBe(true);

    store.setDefault(firstId);
    const afterSetDefault = useAddressStore.getState().addresses;
    expect(afterSetDefault.find((a) => a.id === firstId)?.isDefault).toBe(true);
    expect(afterSetDefault.find((a) => a.id === secondId)?.isDefault).toBe(
      false,
    );
    expect(selectDefaultAddress(useAddressStore.getState())?.id).toBe(firstId);
  });

  it("strips undefined optional fields before writing to /api/addresses", () => {
    useAddressStore
      .getState()
      .addAddress(makeInput({ addressLine2: undefined, landmark: undefined }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/addresses");
    expect(init.method).toBe("PUT");

    const payload = JSON.parse(String(init.body)) as {
      uid: string;
      addresses: Record<string, unknown>[];
    };
    expect(payload.uid).toBe("user-1");
    expect("addressLine2" in payload.addresses[0]).toBe(false);
    expect("landmark" in payload.addresses[0]).toBe(false);
  });

  it("promotes the first remaining address when removing the default address", () => {
    const a1 = makeAddress("a1", true);
    const a2 = makeAddress("a2", false);
    const a3 = makeAddress("a3", false);
    useAddressStore.setState({ addresses: [a1, a2, a3] });

    useAddressStore.getState().removeAddress("a1");

    expect(useAddressStore.getState().addresses).toEqual([
      { ...a2, isDefault: true },
      a3,
    ]);
  });

  it("rolls back optimistic addresses and sets error when API write fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const initial = [makeAddress("a1", true)];
    useAddressStore.setState({ addresses: initial, error: null });
    fetchMock.mockReturnValueOnce(errorResponse(500, "Write failed"));

    useAddressStore.getState().addAddress(makeInput({ type: "Other" }));
    await flushPromises();

    expect(useAddressStore.getState().addresses).toEqual(initial);
    expect(useAddressStore.getState().error).toBe("Write failed");
    errSpy.mockRestore();
  });

  it("syncs addresses from /api/addresses and aborts in-flight fetch on cleanup", async () => {
    const synced = [makeAddress("a1", true)];
    let capturedSignal: AbortSignal | undefined;
    let resolveFetch!: (value: Response) => void;

    fetchMock.mockImplementationOnce((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
    });

    const cleanup = initAddressSync();
    expect(useAddressStore.getState().loading).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/addresses?uid=user-1",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    resolveFetch({
      ok: true,
      status: 200,
      json: async () => ({ addresses: synced }),
    } as Response);
    await flushPromises();

    expect(useAddressStore.getState().addresses).toEqual(synced);
    expect(useAddressStore.getState().loading).toBe(false);

    cleanup();
    expect(capturedSignal?.aborted).toBe(true);
  });
});
