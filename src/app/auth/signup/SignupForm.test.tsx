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
import SignupForm from "./SignupForm";

const {
    FIELD_ORDER,
    mockRouter,
    mockToast,
    mockSignUp,
    mockValidateField,
    mockValidateForm,
    mockBuildPayload,
    mockGetAuthErrorMessage,
    mockGetErrorCode,
    fieldRules,
} = vi.hoisted(() => {
    const FIELD_ORDER = [
        "fullName",
        "email",
        "password",
        "mobileNumber",
        "referralCode",
    ] as const;

    const fieldRules = (
        name: string,
        value: string,
        referralEnabled: boolean,
    ): string => {
        switch (name) {
            case "fullName":
                return value.trim() ? "" : "Enter your full name.";
            case "email":
                return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
                    ? ""
                    : "Enter a valid email address.";
            case "password":
                return value.length >= 8
                    ? ""
                    : "Password must be at least 8 characters.";
            case "mobileNumber":
                return !value || value.length === 10
                    ? ""
                    : "Enter a 10-digit mobile number.";
            case "referralCode":
                return referralEnabled && !value.trim()
                    ? "Enter a referral code or remove it."
                    : "";
            default:
                return "";
        }
    };

    return {
        FIELD_ORDER,
        fieldRules,
        mockRouter: { replace: vi.fn(), refresh: vi.fn() },
        mockToast: {
            loading: vi.fn(),
            success: vi.fn(),
            error: vi.fn(),
            dismiss: vi.fn(),
        },
        mockSignUp: vi.fn(),
        mockValidateField: vi.fn(),
        mockValidateForm: vi.fn(),
        mockBuildPayload: vi.fn(),
        mockGetAuthErrorMessage: vi.fn(),
        mockGetErrorCode: vi.fn(),
    };
});

vi.mock("next/navigation", () => ({
    useRouter: () => mockRouter,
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
    signUpWithEmail: mockSignUp,
}));

vi.mock("@/components/layout/AuthHeader", () => ({
    default: ({ variant }: { variant?: string }) => (
        <div data-testid="auth-header" data-variant={variant} />
    ),
}));

vi.mock("@/lib/validation/signup", () => ({
    ALL_SIGNUP_FIELDS_TOUCHED: {
        fullName: true,
        email: true,
        password: true,
        mobileNumber: true,
        referralCode: true,
    },
    SIGNUP_FIELD_ORDER: [...FIELD_ORDER],
    validateSignupField: mockValidateField,
    validateSignupForm: mockValidateForm,
}));

vi.mock("@/lib/auth/signup", () => ({
    EMPTY_SIGNUP_VALUES: {
        fullName: "",
        email: "",
        password: "",
        mobileNumber: "",
        referralCode: "",
    },
    buildSignupPayload: mockBuildPayload,
}));

vi.mock("@/lib/auth/errors", () => ({
    getAuthErrorMessage: mockGetAuthErrorMessage,
    getErrorCode: mockGetErrorCode,
}));

vi.mock("@/lib/format", () => ({
    maskEmail: (email: string) => email.replace(/^(.).*(@.*)$/, "$1***$2"),
}));

const TOAST_ID = "toast-id";

type Values = Record<(typeof FIELD_ORDER)[number], string>;

const authError = (code: string) => Object.assign(new Error(code), { code });

const field = {
    fullName: () => screen.getByLabelText("Full name") as HTMLInputElement,
    email: () => screen.getByLabelText("Email address") as HTMLInputElement,
    password: () => screen.getByLabelText("Password") as HTMLInputElement,
    mobile: () => screen.getByLabelText(/mobile number/i) as HTMLInputElement,
    referral: () => screen.getByLabelText("Referral code") as HTMLInputElement,
    consent: () =>
        screen.getByLabelText(/delivery updates and offers on whatsapp/i) as HTMLInputElement,
};

const getSubmit = () =>
    document.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const getPasswordToggle = () =>
    screen.getByRole("button", { name: /(show|hide) password/i });
const getReferralToggle = () =>
    screen.getByRole("button", { name: /referral code/i });

const type = (input: HTMLInputElement, value: string) =>
    fireEvent.change(input, { target: { value } });

const fillValid = () => {
    type(field.fullName(), "John Doe");
    type(field.email(), "john@example.com");
    type(field.password(), "secret123");
};

const submit = () => fireEvent.click(getSubmit());

describe("SignupForm", () => {
    let logSpy: ReturnType<typeof vi.spyOn>;
    let warnSpy: ReturnType<typeof vi.spyOn>;
    let errorSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        mockRouter.replace.mockReset();
        mockRouter.refresh.mockReset();
        Object.values(mockToast).forEach((fn) => fn.mockReset());
        mockToast.loading.mockReturnValue(TOAST_ID);
        mockSignUp.mockReset();
        mockSignUp.mockResolvedValue({
            isSignUpComplete: false,
            userId: "uid-1",
            nextStep: { signUpStep: "CONFIRM_SIGN_UP" },
        });

        mockValidateField.mockReset();
        mockValidateField.mockImplementation(
            (name: string, value: string, referralEnabled: boolean) =>
                fieldRules(name, value, referralEnabled),
        );
        mockValidateForm.mockReset();
        mockValidateForm.mockImplementation(
            (values: Values, referralEnabled: boolean) => {
                const result: Partial<Record<string, string>> = {};
                for (const name of FIELD_ORDER) {
                    const message = fieldRules(name, values[name] ?? "", referralEnabled);
                    if (message) result[name] = message;
                }
                return result;
            },
        );
        mockBuildPayload.mockReset();
        mockBuildPayload.mockImplementation(
            (
                values: Values,
                options: { referralEnabled: boolean; whatsappConsent: boolean },
            ) => ({
                fullName: values.fullName.trim(),
                email: values.email.trim().toLowerCase(),
                password: values.password,
                mobileNumber: values.mobileNumber || null,
                referralCode: options.referralEnabled ? values.referralCode : null,
                whatsappNotifications:
                    options.whatsappConsent && Boolean(values.mobileNumber),
            }),
        );
        mockGetErrorCode.mockReset();
        mockGetErrorCode.mockImplementation((error: unknown) =>
            typeof error === "object" && error !== null && "code" in error
                ? String((error as { code: unknown }).code)
                : "unknown",
        );
        mockGetAuthErrorMessage.mockReset();
        mockGetAuthErrorMessage.mockImplementation((code: string) => `msg:${code}`);

        logSpy = vi.spyOn(console, "log").mockImplementation(() => { });
        warnSpy = vi.spyOn(console, "warn").mockImplementation(() => { });
        errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });
    });

    afterEach(() => {
        cleanup();
        logSpy.mockRestore();
        warnSpy.mockRestore();
        errorSpy.mockRestore();
    });

    describe("rendering", () => {
        it("renders the register header and headings", () => {
            render(<SignupForm />);

            expect(screen.getByTestId("auth-header")).toHaveAttribute(
                "data-variant",
                "register",
            );
            expect(
                screen.getByRole("heading", { level: 1, name: "Create your account" }),
            ).toBeInTheDocument();
            expect(
                screen.getByRole("heading", {
                    level: 2,
                    name: /fresh groceries at your door in 10 minutes/i,
                }),
            ).toBeInTheDocument();
        });

        it("does not render any image", () => {
            const { container } = render(<SignupForm />);

            expect(screen.queryByRole("img")).not.toBeInTheDocument();
            expect(container.querySelector("img")).toBeNull();
        });

        it("shows the new-user offer and perks", () => {
            render(<SignupForm />);

            expect(screen.getByText("New user special")).toBeInTheDocument();
            expect(
                screen.getByText("Flat ₹100 off your first 3 orders"),
            ).toBeInTheDocument();
            expect(screen.getByText("Delivered in 8-12 minutes")).toBeInTheDocument();
            expect(
                screen.getByText("Wholesale prices on 5,000+ essentials"),
            ).toBeInTheDocument();
            expect(
                screen.getByText("Quality checked, from farm to doorstep"),
            ).toBeInTheDocument();
        });

        it("renders fields with the right input hints for browsers", () => {
            render(<SignupForm />);

            expect(field.fullName()).toHaveAttribute("autocomplete", "name");
            expect(field.email()).toHaveAttribute("type", "email");
            expect(field.email()).toHaveAttribute("autocomplete", "email");
            expect(field.password()).toHaveAttribute("type", "password");
            expect(field.password()).toHaveAttribute("autocomplete", "new-password");
            expect(field.mobile()).toHaveAttribute("type", "tel");
            expect(field.mobile()).toHaveAttribute("inputmode", "numeric");
            expect(field.mobile()).toHaveAttribute("maxlength", "10");
            expect(screen.getByText("+91")).toBeInTheDocument();
            expect(screen.getByText("(optional)")).toBeInTheDocument();
        });

        it("starts with WhatsApp consent on, no referral field and no errors", () => {
            render(<SignupForm />);

            expect(field.consent()).toBeChecked();
            expect(screen.queryByLabelText("Referral code")).not.toBeInTheDocument();
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
            expect(getSubmit()).toHaveTextContent("Create account");
        });

        it("links to login", () => {
            render(<SignupForm />);

            expect(screen.getByRole("link", { name: /log in/i })).toHaveAttribute(
                "href",
                "/auth/login",
            );
        });
    });

    describe("field validation", () => {
        it("validates a field on blur and logs a warning", () => {
            render(<SignupForm />);

            fireEvent.blur(field.fullName());

            expect(screen.getByRole("alert")).toHaveTextContent("Enter your full name.");
            expect(field.fullName()).toHaveAttribute("aria-invalid", "true");
            expect(field.fullName()).toHaveAttribute("aria-describedby", "fullName-error");
            expect(warnSpy).toHaveBeenCalledWith(
                '[Signup] Validation failed on "fullName": Enter your full name.',
            );
        });

        it("does not show an error for a valid value on blur", () => {
            render(<SignupForm />);

            type(field.email(), "john@example.com");
            fireEvent.blur(field.email());

            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
            expect(warnSpy).not.toHaveBeenCalled();
        });

        it("stays quiet while typing until the field has been blurred", () => {
            render(<SignupForm />);

            type(field.email(), "not-an-email");

            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("re-validates live after the field was touched", () => {
            render(<SignupForm />);

            fireEvent.blur(field.fullName());
            expect(screen.getByRole("alert")).toBeInTheDocument();

            type(field.fullName(), "John");
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();

            type(field.fullName(), "");
            expect(screen.getByRole("alert")).toHaveTextContent("Enter your full name.");
        });

        it("keeps only digits in the mobile number and caps it at 10", () => {
            render(<SignupForm />);

            type(field.mobile(), "98a76-54321x99");

            expect(field.mobile()).toHaveValue("9876543219");
        });

        it("flags a short mobile number after blur", () => {
            render(<SignupForm />);

            type(field.mobile(), "12345");
            fireEvent.blur(field.mobile());

            expect(screen.getByRole("alert")).toHaveTextContent(
                "Enter a 10-digit mobile number.",
            );
        });
    });

    describe("password visibility", () => {
        it("toggles between hidden and visible and keeps the value", () => {
            render(<SignupForm />);

            type(field.password(), "secret123");
            expect(field.password()).toHaveAttribute("type", "password");
            expect(getPasswordToggle()).toHaveAccessibleName("Show password");

            fireEvent.click(getPasswordToggle());
            expect(field.password()).toHaveAttribute("type", "text");
            expect(field.password()).toHaveValue("secret123");
            expect(getPasswordToggle()).toHaveAccessibleName("Hide password");

            fireEvent.click(getPasswordToggle());
            expect(field.password()).toHaveAttribute("type", "password");
        });
    });

    describe("referral code", () => {
        it("expands and collapses the referral field", () => {
            render(<SignupForm />);

            expect(getReferralToggle()).toHaveAttribute("aria-expanded", "false");
            expect(getReferralToggle()).toHaveTextContent("Have a referral code?");

            fireEvent.click(getReferralToggle());
            expect(field.referral()).toBeInTheDocument();
            expect(getReferralToggle()).toHaveAttribute("aria-expanded", "true");
            expect(getReferralToggle()).toHaveTextContent("Remove referral code");

            fireEvent.click(getReferralToggle());
            expect(screen.queryByLabelText("Referral code")).not.toBeInTheDocument();
        });

        it("clears the code and its error when removed", () => {
            render(<SignupForm />);

            fireEvent.click(getReferralToggle());
            fireEvent.blur(field.referral());
            expect(screen.getByRole("alert")).toHaveTextContent(
                "Enter a referral code or remove it.",
            );

            type(field.referral(), "FRESH10");
            fireEvent.click(getReferralToggle());
            fireEvent.click(getReferralToggle());

            expect(field.referral()).toHaveValue("");
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });
    });

    describe("submit validation", () => {
        it("reveals every error, toasts a count and focuses the first invalid field", () => {
            render(<SignupForm />);

            submit();

            expect(screen.getAllByRole("alert")).toHaveLength(3);
            expect(mockToast.error).toHaveBeenCalledWith(
                "Please fix 3 fields to continue.",
            );
            expect(field.fullName()).toHaveFocus();
            expect(mockBuildPayload).not.toHaveBeenCalled();
            expect(mockSignUp).not.toHaveBeenCalled();
        });

        it("toasts the message itself when exactly one field is invalid", () => {
            render(<SignupForm />);

            type(field.fullName(), "John Doe");
            type(field.email(), "john@example.com");
            type(field.password(), "abc");
            submit();

            expect(mockToast.error).toHaveBeenCalledWith(
                "Password must be at least 8 characters.",
            );
            expect(field.password()).toHaveFocus();
            expect(field.password()).toHaveAttribute("aria-invalid", "true");
            expect(mockSignUp).not.toHaveBeenCalled();
        });

        it("requires a code when the referral field is open", () => {
            render(<SignupForm />);

            fillValid();
            fireEvent.click(getReferralToggle());
            submit();

            expect(mockToast.error).toHaveBeenCalledWith(
                "Enter a referral code or remove it.",
            );
            expect(field.referral()).toHaveFocus();
            expect(mockSignUp).not.toHaveBeenCalled();
        });
    });

    describe("signing up", () => {
        it("creates the account, sends verification code, and redirects to verify-email", async () => {
            render(<SignupForm />);

            fillValid();
            submit();

            expect(mockBuildPayload).toHaveBeenCalledWith(
                expect.objectContaining({
                    fullName: "John Doe",
                    email: "john@example.com",
                    password: "secret123",
                }),
                { referralEnabled: false, whatsappConsent: true },
            );
            expect(mockToast.loading).toHaveBeenCalledWith("Creating your account...");
            expect(mockSignUp).toHaveBeenCalledWith({
                fullName: "John Doe",
                email: "john@example.com",
                password: "secret123",
                mobileNumber: null,
                referralCode: null,
                whatsappNotifications: false,
            });

            await waitFor(() => {
                expect(mockToast.success).toHaveBeenCalledWith(
                    "Verification code sent! Check your email.",
                    { id: TOAST_ID, duration: 2000 },
                );
            });

            await waitFor(() => {
                expect(mockRouter.replace).toHaveBeenCalledWith(
                    "/auth/verify-email?email=john%40example.com",
                );
            });
        });

        it("sends the mobile number, referral code and consent when provided", async () => {
            render(<SignupForm />);

            fillValid();
            type(field.mobile(), "9876543210");
            fireEvent.click(getReferralToggle());
            type(field.referral(), "FRESH10");
            submit();

            expect(mockBuildPayload).toHaveBeenCalledWith(expect.any(Object), {
                referralEnabled: true,
                whatsappConsent: true,
            });
            expect(mockSignUp).toHaveBeenCalledWith({
                fullName: "John Doe",
                email: "john@example.com",
                password: "secret123",
                mobileNumber: "+919876543210",
                referralCode: "FRESH10",
                whatsappNotifications: true,
            });
            await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
        });

        it("passes WhatsApp consent as off when the box is unticked", async () => {
            render(<SignupForm />);

            fireEvent.click(field.consent());
            expect(field.consent()).not.toBeChecked();

            fillValid();
            type(field.mobile(), "9876543210");
            submit();

            expect(mockBuildPayload).toHaveBeenCalledWith(expect.any(Object), {
                referralEnabled: false,
                whatsappConsent: false,
            });
            expect(mockSignUp).toHaveBeenCalledWith({
                fullName: "John Doe",
                email: "john@example.com",
                password: "secret123",
                mobileNumber: "+919876543210",
                referralCode: null,
                whatsappNotifications: false,
            });
            await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
        });

        it("warns when consent is ticked without a mobile number", async () => {
            render(<SignupForm />);

            fillValid();
            submit();

            expect(warnSpy).toHaveBeenCalledWith(
                "[Signup] WhatsApp consent ticked but no mobile number given; consent ignored.",
            );
            await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
        });

        it("does not log the full email address", async () => {
            render(<SignupForm />);

            fillValid();
            submit();
            await waitFor(() => expect(mockToast.success).toHaveBeenCalled());

            expect(logSpy).toHaveBeenCalledWith(
                "[Signup] Creating Cognito account for",
                "j***@example.com",
            );
            expect(logSpy).not.toHaveBeenCalledWith(
                expect.anything(),
                "john@example.com",
            );
        });

        it("locks the form while the request is in flight", () => {
            mockSignUp.mockReturnValue(new Promise(() => { }));
            render(<SignupForm />);

            fillValid();
            submit();

            expect(getSubmit()).toBeDisabled();
            expect(getSubmit()).toHaveTextContent("Creating account...");
            expect(field.fullName()).toBeDisabled();
            expect(field.email()).toBeDisabled();
            expect(field.password()).toBeDisabled();
            expect(field.mobile()).toBeDisabled();
            expect(field.consent()).toBeDisabled();
            expect(getPasswordToggle()).toBeDisabled();
            expect(getReferralToggle()).toBeDisabled();
        });

        it("ignores a second submit while a request is in flight", () => {
            mockSignUp.mockReturnValue(new Promise(() => { }));
            render(<SignupForm />);

            fillValid();
            submit();
            fireEvent.submit(getSubmit().closest("form")!);

            expect(mockSignUp).toHaveBeenCalledTimes(1);
            expect(mockToast.loading).toHaveBeenCalledTimes(1);
        });

        it("cancels the pending redirect if unmounted", async () => {
            const { unmount } = render(<SignupForm />);

            fillValid();
            submit();
            await waitFor(() => expect(mockToast.success).toHaveBeenCalled());

            unmount();
            await new Promise((resolve) => setTimeout(resolve, 500));

            expect(mockRouter.replace).not.toHaveBeenCalled();
            expect(mockRouter.refresh).not.toHaveBeenCalled();
        });
    });

    describe("signup failures", () => {
        it("marks the email as taken and focuses it", async () => {
            mockSignUp.mockRejectedValue(authError("UsernameExistsException"));
            render(<SignupForm />);

            fillValid();
            submit();

            await waitFor(() => {
                expect(mockToast.error).toHaveBeenCalledWith(
                    "msg:auth/email-already-in-use",
                    { id: TOAST_ID },
                );
            });
            expect(await screen.findByRole("alert")).toHaveTextContent(
                "This email is already registered.",
            );
            await waitFor(() => expect(field.email()).toHaveFocus());
            expect(field.email()).toHaveAttribute("aria-invalid", "true");
            expect(mockRouter.replace).not.toHaveBeenCalled();
        });

        it("toasts the mapped message for other errors and re-enables the form", async () => {
            mockSignUp.mockRejectedValue(authError("InvalidPasswordException"));
            render(<SignupForm />);

            fillValid();
            submit();

            await waitFor(() => {
                expect(mockToast.error).toHaveBeenCalledWith("msg:auth/weak-password", {
                    id: TOAST_ID,
                });
            });
            await waitFor(() => expect(getSubmit()).toBeEnabled());
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
            expect(field.email()).toBeEnabled();
            expect(errorSpy).toHaveBeenCalledWith(
                "[Signup] Cognito signup failed:",
                "auth/weak-password",
                expect.any(Error),
            );
        });

        it("falls back to a generic message when none is mapped", async () => {
            mockGetAuthErrorMessage.mockReturnValue("");
            mockSignUp.mockRejectedValue(authError("InternalErrorException"));
            render(<SignupForm />);

            fillValid();
            submit();

            await waitFor(() => {
                expect(mockToast.error).toHaveBeenCalledWith(
                    "Something went wrong. Please try again.",
                    { id: TOAST_ID },
                );
            });
        });

        it("lets the user try again after a failure", async () => {
            mockSignUp.mockRejectedValueOnce(authError("NetworkError"));
            render(<SignupForm />);

            fillValid();
            submit();
            await waitFor(() => expect(mockToast.error).toHaveBeenCalled());
            await waitFor(() => expect(getSubmit()).toBeEnabled());

            submit();

            await waitFor(() => {
                expect(mockToast.success).toHaveBeenCalledWith(
                    "Verification code sent! Check your email.",
                    { id: TOAST_ID, duration: 2000 },
                );
            });
            expect(mockSignUp).toHaveBeenCalledTimes(2);
        });
    });
});