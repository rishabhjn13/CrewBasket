// @vitest-environment jsdom
import React from "react";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginForm from "./LoginForm";

const {
    mockReplace,
    mockToast,
    mockSignInWithEmail,
    mockSignInWithGoogle,
    mockSendPasswordReset,
    mockFetchUserAttributes,
} = vi.hoisted(() => ({
    mockReplace: vi.fn(),
    mockToast: {
        loading: vi.fn(),
        success: vi.fn(),
        error: vi.fn(),
        dismiss: vi.fn(),
    },
    mockSignInWithEmail: vi.fn(),
    mockSignInWithGoogle: vi.fn(),
    mockSendPasswordReset: vi.fn(),
    mockFetchUserAttributes: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: mockReplace }),
}));

vi.mock("next/link", () => ({
    default: ({
        children,
        href,
        ...rest
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

vi.mock("react-hot-toast", () => ({
    default: mockToast,
}));

vi.mock("@/services/aws/auth", () => ({
    signInWithEmail: mockSignInWithEmail,
    signInWithGoogle: mockSignInWithGoogle,
    sendPasswordReset: mockSendPasswordReset,
}));

vi.mock("aws-amplify/auth", () => ({
    fetchUserAttributes: mockFetchUserAttributes,
}));

vi.mock("@/components/layout/AuthHeader", () => ({
    default: ({ variant }: { variant?: string }) => (
        <div data-testid="auth-header" data-variant={variant} />
    ),
}));

const TOAST_ID = "toast-id";
const VALID_EMAIL = "user@example.com";
const VALID_PASSWORD = "secret123";

const signedInResult = () => ({
    isSignedIn: true,
    nextStep: { signInStep: "DONE" },
});

const authError = (code: string) => Object.assign(new Error(code), { code });

const getEmail = () => screen.getByLabelText("Email Address") as HTMLInputElement;
const getPassword = () => screen.getByLabelText("Password") as HTMLInputElement;
const getRemember = () =>
    screen.getByLabelText("Remember this device") as HTMLInputElement;
const getSubmit = () =>
    document.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const getGoogle = () =>
    screen.getByRole("button", { name: /continue with google/i });
const getForgot = () => screen.getByRole("button", { name: /forgot password/i });
const getToggle = () =>
    screen.getByRole("button", { name: /(show|hide) password/i });

const fill = (email = VALID_EMAIL, password = VALID_PASSWORD) => {
    fireEvent.change(getEmail(), { target: { value: email } });
    fireEvent.change(getPassword(), { target: { value: password } });
};

const submit = () => fireEvent.click(getSubmit());

describe("LoginForm", () => {
    let errorSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        mockReplace.mockReset();
        mockSignInWithEmail.mockReset();
        mockSignInWithGoogle.mockReset();
        mockSendPasswordReset.mockReset();
        mockFetchUserAttributes.mockReset();
        mockFetchUserAttributes.mockResolvedValue({ name: "Rishabh Jain" });
        Object.values(mockToast).forEach((fn) => fn.mockReset());
        mockToast.loading.mockReturnValue(TOAST_ID);

        errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });
    });

    afterEach(() => {
        cleanup();
        errorSpy.mockRestore();
    });

    describe("rendering", () => {
        it("renders the login header, heading, fields and actions", () => {
            render(<LoginForm />);

            expect(screen.getByTestId("auth-header")).toHaveAttribute(
                "data-variant",
                "login",
            );
            expect(
                screen.getByRole("heading", { level: 1, name: "Welcome Back" }),
            ).toBeInTheDocument();
            expect(
                screen.getByRole("heading", { name: /farm-fresh groceries/i }),
            ).toBeInTheDocument();

            expect(getEmail()).toHaveAttribute("type", "email");
            expect(getEmail()).toHaveAttribute("autocomplete", "email");
            expect(getPassword()).toHaveAttribute("type", "password");
            expect(getPassword()).toHaveAttribute("autocomplete", "current-password");
            expect(getRemember()).toBeChecked();
            expect(getSubmit()).toHaveTextContent("Log In");
            expect(getGoogle()).toBeInTheDocument();
            expect(getForgot()).toBeInTheDocument();
        });

        it("links to signup and support", () => {
            render(<LoginForm />);

            expect(screen.getByRole("link", { name: /sign up/i })).toHaveAttribute(
                "href",
                "/auth/signup",
            );
            expect(
                screen.getByRole("link", { name: /get help/i }),
            ).toHaveAttribute("href", "/support");
        });

        it("starts with no validation errors", () => {
            render(<LoginForm />);

            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
            expect(getEmail()).toHaveAttribute("aria-invalid", "false");
            expect(getPassword()).toHaveAttribute("aria-invalid", "false");
        });
    });

    describe("validation", () => {
        it("requires both fields, toasts the first error and focuses the email input", () => {
            render(<LoginForm />);

            submit();

            expect(
                screen.getByText("Please enter your email address."),
            ).toBeInTheDocument();
            expect(screen.getByText("Please enter your password.")).toBeInTheDocument();
            expect(mockToast.error).toHaveBeenCalledWith(
                "Please enter your email address.",
            );
            expect(getEmail()).toHaveFocus();
            expect(getEmail()).toHaveAttribute("aria-invalid", "true");
            expect(getEmail()).toHaveAttribute("aria-describedby", "email-error");
            expect(getPassword()).toHaveAttribute("aria-invalid", "true");
            expect(getPassword()).toHaveAttribute("aria-describedby", "password-error");
            expect(mockSignInWithEmail).not.toHaveBeenCalled();
        });

        it("treats a whitespace-only email as missing", () => {
            render(<LoginForm />);

            fill("   ", VALID_PASSWORD);
            submit();

            expect(
                screen.getByText("Please enter your email address."),
            ).toBeInTheDocument();
            expect(mockSignInWithEmail).not.toHaveBeenCalled();
        });

        it("rejects a malformed email", () => {
            render(<LoginForm />);

            fill("not-an-email", VALID_PASSWORD);
            submit();

            expect(
                screen.getByText("Enter a valid email like name@example.com."),
            ).toBeInTheDocument();
            expect(getEmail()).toHaveFocus();
            expect(mockSignInWithEmail).not.toHaveBeenCalled();
        });

        it("focuses the password input when only the password is missing", () => {
            render(<LoginForm />);

            fill(VALID_EMAIL, "");
            submit();

            expect(screen.getByText("Please enter your password.")).toBeInTheDocument();
            expect(
                screen.queryByText("Please enter your email address."),
            ).not.toBeInTheDocument();
            expect(mockToast.error).toHaveBeenCalledWith("Please enter your password.");
            expect(getPassword()).toHaveFocus();
            expect(mockSignInWithEmail).not.toHaveBeenCalled();
        });

        it("clears a field's error as soon as the user edits it", () => {
            render(<LoginForm />);

            submit();
            expect(
                screen.getByText("Please enter your email address."),
            ).toBeInTheDocument();
            expect(screen.getByText("Please enter your password.")).toBeInTheDocument();

            fireEvent.change(getEmail(), { target: { value: "a" } });

            expect(
                screen.queryByText("Please enter your email address."),
            ).not.toBeInTheDocument();
            expect(screen.getByText("Please enter your password.")).toBeInTheDocument();

            fireEvent.change(getPassword(), { target: { value: "a" } });
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });
    });

    describe("email login", () => {
        it("signs in with a trimmed, lowercased email and redirects after a short delay", async () => {
            mockSignInWithEmail.mockResolvedValue(signedInResult());
            render(<LoginForm />);

            fill("  User@Example.COM  ", VALID_PASSWORD);
            submit();

            expect(mockToast.loading).toHaveBeenCalledWith("Logging you in...");
            expect(mockSignInWithEmail).toHaveBeenCalledWith(
                VALID_EMAIL,
                VALID_PASSWORD,
            );

            await waitFor(() => {
                expect(mockToast.success).toHaveBeenCalledWith("Welcome back, Rishabh!", {
                    id: TOAST_ID,
                    duration: 2000,
                });
            });
            expect(mockReplace).not.toHaveBeenCalled();

            await waitFor(() => {
                expect(mockReplace).toHaveBeenCalledWith("/");
            });
            expect(mockReplace).toHaveBeenCalledTimes(1);
        });

        it("greets without a name when the account has no display name", async () => {
            mockSignInWithEmail.mockResolvedValue(signedInResult());
            mockFetchUserAttributes.mockResolvedValue({});
            render(<LoginForm />);

            fill();
            submit();

            await waitFor(() => {
                expect(mockToast.success).toHaveBeenCalledWith("Welcome back!", {
                    id: TOAST_ID,
                    duration: 2000,
                });
            });
        });

        it("redirects to verify-email when account is not confirmed", async () => {
            mockSignInWithEmail.mockResolvedValue({
                isSignedIn: false,
                nextStep: { signInStep: "CONFIRM_SIGN_UP" },
            });
            render(<LoginForm />);

            fill();
            submit();

            await waitFor(() => {
                expect(mockReplace).toHaveBeenCalledWith(
                    "/auth/verify-email?email=user%40example.com",
                );
            });
        });

        it("locks the form while signing in", () => {
            mockSignInWithEmail.mockReturnValue(new Promise(() => { }));
            render(<LoginForm />);

            fill();
            submit();

            expect(getSubmit()).toBeDisabled();
            expect(getSubmit()).toHaveTextContent("Logging in...");
            expect(getEmail()).toBeDisabled();
            expect(getPassword()).toBeDisabled();
            expect(getRemember()).toBeDisabled();
            expect(getToggle()).toBeDisabled();
            expect(getForgot()).toBeDisabled();
            expect(getGoogle()).toBeDisabled();
        });

        it("ignores a second submit while a login is in flight", () => {
            mockSignInWithEmail.mockReturnValue(new Promise(() => { }));
            render(<LoginForm />);

            fill();
            submit();
            fireEvent.submit(getSubmit().closest("form")!);

            expect(mockSignInWithEmail).toHaveBeenCalledTimes(1);
            expect(mockToast.loading).toHaveBeenCalledTimes(1);
        });

        it.each([
            ["auth/invalid-credential", "Invalid email or password. Please try again."],
            ["auth/user-not-found", "Invalid email or password. Please try again."],
            ["auth/wrong-password", "Invalid email or password. Please try again."],
            ["auth/invalid-email", "That email address looks invalid."],
            [
                "auth/user-disabled",
                "This account has been disabled. Please contact support.",
            ],
            [
                "auth/too-many-requests",
                "Too many failed attempts. Please try again later.",
            ],
            [
                "auth/network-request-failed",
                "Network error. Check your connection and try again.",
            ],
            ["auth/something-new", "Failed to log in. Please try again."],
        ])("maps %s to a friendly message", async (code, message) => {
            mockSignInWithEmail.mockRejectedValue(authError(code));
            render(<LoginForm />);

            fill();
            submit();

            expect(await screen.findByRole("alert")).toHaveTextContent(message);
            expect(mockToast.error).toHaveBeenCalledWith(message, { id: TOAST_ID });
            expect(errorSpy).toHaveBeenCalledWith("[Login] Cognito login failed:", code);
            expect(mockReplace).not.toHaveBeenCalled();

            expect(getSubmit()).toBeEnabled();
            expect(getEmail()).toBeEnabled();
        });

        it("falls back to the generic message for errors without a code", async () => {
            mockSignInWithEmail.mockRejectedValue(new Error("boom"));
            render(<LoginForm />);

            fill();
            submit();

            expect(await screen.findByRole("alert")).toHaveTextContent(
                "Failed to log in. Please try again.",
            );
            expect(errorSpy).toHaveBeenCalledWith("[Login] Cognito login failed:", "unknown");
        });

        it("clears the login error when the user edits a field", async () => {
            mockSignInWithEmail.mockRejectedValue(authError("auth/wrong-password"));
            render(<LoginForm />);

            fill();
            submit();
            await screen.findByRole("alert");

            fireEvent.change(getPassword(), { target: { value: "new-password" } });

            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("cancels the pending redirect if unmounted", async () => {
            mockSignInWithEmail.mockResolvedValue(signedInResult());
            const { unmount } = render(<LoginForm />);

            fill();
            submit();
            await waitFor(() => expect(mockToast.success).toHaveBeenCalled());

            unmount();
            await new Promise((resolve) => setTimeout(resolve, 500));

            expect(mockReplace).not.toHaveBeenCalled();
        });
    });

    describe("password visibility", () => {
        it("toggles between hidden and visible", () => {
            render(<LoginForm />);

            expect(getPassword()).toHaveAttribute("type", "password");
            expect(getToggle()).toHaveAccessibleName("Show password");

            fireEvent.click(getToggle());
            expect(getPassword()).toHaveAttribute("type", "text");
            expect(getToggle()).toHaveAccessibleName("Hide password");

            fireEvent.click(getToggle());
            expect(getPassword()).toHaveAttribute("type", "password");
        });

        it("keeps the typed password when toggling", () => {
            render(<LoginForm />);

            fireEvent.change(getPassword(), { target: { value: VALID_PASSWORD } });
            fireEvent.click(getToggle());

            expect(getPassword()).toHaveValue(VALID_PASSWORD);
        });
    });

    describe("google login", () => {
        it("initiates Google OAuth redirect", async () => {
            mockSignInWithGoogle.mockResolvedValue(undefined);
            render(<LoginForm />);

            fireEvent.click(getGoogle());

            expect(mockToast.loading).toHaveBeenCalledWith("Opening Google...");
            expect(mockSignInWithGoogle).toHaveBeenCalledTimes(1);
        });

        it("locks the form while Google redirect is in progress", () => {
            mockSignInWithGoogle.mockReturnValue(new Promise(() => { }));
            render(<LoginForm />);

            fireEvent.click(getGoogle());

            expect(getGoogle()).toBeDisabled();
            expect(getSubmit()).toBeDisabled();
            expect(getEmail()).toBeDisabled();
        });

        it.each(["auth/popup-closed-by-user", "auth/cancelled-popup-request"])(
            "quietly dismisses the toast when the popup is cancelled (%s)",
            async (code) => {
                mockSignInWithGoogle.mockRejectedValue(authError(code));
                render(<LoginForm />);

                fireEvent.click(getGoogle());

                await waitFor(() => {
                    expect(mockToast.dismiss).toHaveBeenCalledWith(TOAST_ID);
                });
                expect(mockToast.error).not.toHaveBeenCalled();
                expect(screen.queryByRole("alert")).not.toBeInTheDocument();
                await waitFor(() => expect(getGoogle()).toBeEnabled());
            },
        );

        it.each([
            [
                "auth/popup-blocked",
                "Your browser blocked the Google popup. Allow popups and try again.",
            ],
            [
                "auth/account-exists-with-different-credential",
                "An account already exists with this email. Log in with your password instead.",
            ],
            [
                "auth/network-request-failed",
                "Network error. Check your connection and try again.",
            ],
            ["auth/internal-error", "Google sign in failed. Please try again."],
        ])("maps %s to a friendly message", async (code, message) => {
            mockSignInWithGoogle.mockRejectedValue(authError(code));
            render(<LoginForm />);

            fireEvent.click(getGoogle());

            expect(await screen.findByRole("alert")).toHaveTextContent(message);
            expect(mockToast.error).toHaveBeenCalledWith(message, { id: TOAST_ID });
            expect(errorSpy).toHaveBeenCalledWith("[Login] Google sign in failed:", code);
            expect(getGoogle()).toBeEnabled();
            expect(mockReplace).not.toHaveBeenCalled();
        });
    });

    describe("forgot password", () => {
        it.each([
            ["empty", ""],
            ["invalid", "not-an-email"],
        ])("asks for a valid email first when the email is %s", (_label, value) => {
            render(<LoginForm />);

            fireEvent.change(getEmail(), { target: { value } });
            fireEvent.click(getForgot());

            expect(
                screen.getByText("Enter your email above to reset your password."),
            ).toBeInTheDocument();
            expect(mockToast.error).toHaveBeenCalledWith(
                "Enter your email above to reset your password.",
            );
            expect(getEmail()).toHaveFocus();
            expect(mockSendPasswordReset).not.toHaveBeenCalled();
        });

        it("sends a reset link to the trimmed, lowercased email", async () => {
            mockSendPasswordReset.mockResolvedValue(undefined);
            render(<LoginForm />);

            fireEvent.change(getEmail(), { target: { value: "  User@Example.com " } });
            fireEvent.click(getForgot());

            expect(mockToast.loading).toHaveBeenCalledWith("Sending reset link...");
            expect(mockSendPasswordReset).toHaveBeenCalledWith(VALID_EMAIL);

            await waitFor(() => {
                expect(mockToast.success).toHaveBeenCalledWith(
                    "If an account exists for this email, a reset link is on its way.",
                    { id: TOAST_ID },
                );
            });
        });

        it.each([
            ["auth/too-many-requests", "Too many requests. Please try again later."],
            [
                "auth/network-request-failed",
                "Network error. Check your connection and try again.",
            ],
            ["auth/invalid-email", "That email address looks invalid."],
            ["auth/unknown-thing", "Could not send the reset link. Please try again."],
        ])("maps %s to a friendly message and masks the email in logs", async (code, message) => {
            mockSendPasswordReset.mockRejectedValue(authError(code));
            render(<LoginForm />);

            fireEvent.change(getEmail(), { target: { value: VALID_EMAIL } });
            fireEvent.click(getForgot());

            await waitFor(() => {
                expect(mockToast.error).toHaveBeenCalledWith(message, { id: TOAST_ID });
            });
            expect(errorSpy).toHaveBeenCalledWith(
                "[Login] Password reset failed:",
                code,
                "u***@example.com",
            );
            expect(errorSpy).not.toHaveBeenCalledWith(
                expect.anything(),
                expect.anything(),
                VALID_EMAIL,
            );
        });
    });
});