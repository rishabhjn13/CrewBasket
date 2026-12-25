// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthProvider"; // adjust path if AuthProvider lives in a different file
import type { User } from "@/store/useAuthStore";
const {
    mockInitializeAuth,
    mockInitAddressSync,
    mockUnsubAuth,
    mockUnsubAddress,
} = vi.hoisted(() => ({
    mockInitializeAuth: vi.fn(),
    mockInitAddressSync: vi.fn(),
    mockUnsubAuth: vi.fn(),
    mockUnsubAddress: vi.fn(),
}));

let mockUser: User | null = null;
let mockLoading = false;

vi.mock("@/store/useAuthStore", () => ({
    initializeAuth: mockInitializeAuth,
    useAuthStore: (
        selector: (state: { user: User | null; loading: boolean }) => unknown,
    ) => selector({ user: mockUser, loading: mockLoading }),
}));

vi.mock("@/store/useAddressStore", () => ({
    initAddressSync: mockInitAddressSync,
}));

vi.mock("@/components/ui/LoadingSpinner", () => ({
    default: () => <div data-testid="loading-spinner">Loading...</div>,
}));

function Consumer() {
    const { user, loading } = useAuth();
    return (
        <div>
            <span>{loading ? "loading" : "ready"}</span>
            <span>{user ? "signed-in" : "guest"}</span>
        </div>
    );
}

describe("AuthProvider and useAuth", () => {
    beforeEach(() => {
        mockUser = null;
        mockLoading = false;
        mockInitializeAuth.mockReset().mockReturnValue(mockUnsubAuth);
        mockInitAddressSync.mockReset().mockReturnValue(mockUnsubAddress);
        mockUnsubAuth.mockClear();
        mockUnsubAddress.mockClear();
    });

    afterEach(() => {
        cleanup();
    });

    it("throws when useAuth is used outside AuthProvider", () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });

        expect(() => render(<Consumer />)).toThrow(
            "useAuth must be used within an AuthProvider",
        );

        errorSpy.mockRestore();
    });

    it("renders LoadingSpinner while loading and initializes/cleans up store syncs", () => {
        mockLoading = true;
        const { container, unmount } = render(
            <AuthProvider>
                <Consumer />
            </AuthProvider>,
        );
        const view = within(container);

        expect(mockInitializeAuth).toHaveBeenCalledTimes(1);
        expect(mockInitAddressSync).toHaveBeenCalledTimes(1);
        expect(view.getByTestId("loading-spinner")).toBeInTheDocument();
        expect(view.queryByText("loading")).not.toBeInTheDocument();

        unmount();
        expect(mockUnsubAuth).toHaveBeenCalledTimes(1);
        expect(mockUnsubAddress).toHaveBeenCalledTimes(1);
    });

    it("renders children and provides user context when loading is false", () => {
        mockLoading = false;
        mockUser = { uid: "u-1" } as User;

        const { container } = render(
            <AuthProvider>
                <Consumer />
            </AuthProvider>,
        );
        const view = within(container);

        expect(view.queryByTestId("loading-spinner")).not.toBeInTheDocument();
        expect(view.getByText("ready")).toBeInTheDocument();
        expect(view.getByText("signed-in")).toBeInTheDocument();
    });
});