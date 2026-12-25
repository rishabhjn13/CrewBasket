// @vitest-environment jsdom
import React from "react";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import VerifyEmailForm from "./VerifyEmailForm";

const { mockRouter, mockToast, mockVerify, mockSend } = vi.hoisted(() => ({
    mockRouter: { replace: vi.fn(), refresh: vi.fn() },
    mockToast: {
        loading: vi.fn(),
        success: vi.fn(),
        error: vi.fn(),
        dismiss: vi.fn(),
    },
    mockVerify: vi.fn(),
    mockSend: vi.fn(),
}));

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

vi.mock("@/services/aws/emailVerification", () => ({
    verifyEmailCode: mockVerify,
    sendEmailCode: mockSend,
}));

vi.mock("@/components/layout/AuthHeader", () => ({
    default: ({ variant }: { variant?: string }) => (
        <div data-testid="auth-header" data-variant={variant} />
    ),
}));

vi.mock("@/lib/format", () => ({
    maskEmail: (email: string) => email.replace(/^(.).*(@.*)$/, "$1***$2"),
}));

const EMAIL = "john@example.com";
const TOAST_ID = "toast-id";

const codeError = (code: string) => Object.assign(new Error(code), { code });

const getBox = (position: number) =>
    screen.getByLabelText(`Digit ${position} of 6`) as HTMLInputElement;
const getBoxes = () =>
    Array.from({ length: 6 }, (_, i) => getBox(i + 1));
const getValues = () => getBoxes().map((box) => box.value).join("");
const getSubmit = () =>
    document.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const getResend = () => screen.getByRole("button", { name: /resend code/i });

const typeDigit = (position: number, value: string) =>
    fireEvent.change(getBox(position), { target: { value } });

const typeCode = (code: string) =>
    code.split("").forEach((char, i) => typeDigit(i + 1, char));

const paste = (position: number, text: string) =>
    fireEvent.paste(getBox(position), {
        clipboardData: { getData: () => text },
    });

const renderForm = (email = EMAIL) => render(<VerifyEmailForm email={email} />);

describe("VerifyEmailForm", () => {
    let logSpy: ReturnType<typeof vi.spyOn>;
    let errorSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        mockRouter.replace.mockReset();
        mockRouter.refresh.mockReset();
        Object.values(mockToast).forEach((fn) => fn.mockReset());
        mockToast.loading.mockReturnValue(TOAST_ID);
        mockVerify.mockReset();
        mockVerify.mockResolvedValue(undefined);
        mockSend.mockReset();
        mockSend.mockResolvedValue(undefined);

        logSpy = vi.spyOn(console, "log").mockImplementation(() => { });
        errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        logSpy.mockRestore();
        errorSpy.mockRestore();
    });

    describe("rendering", () => {
        it("renders the register header, headings and the email", () => {
            renderForm();

            expect(screen.getByTestId("auth-header")).toHaveAttribute(
                "data-variant",
                "register",
            );
            expect(
                screen.getByRole("heading", { level: 1, name: "Verify your email" }),
            ).toBeInTheDocument();
            expect(
                screen.getByRole("heading", {
                    level: 2,
                    name: /one quick step to secure your account/i,
                }),
            ).toBeInTheDocument();
            expect(screen.getByText(EMAIL)).toBeInTheDocument();
        });

        it("does not render any image", () => {
            const { container } = renderForm();

            expect(screen.queryByRole("img")).not.toBeInTheDocument();
            expect(container.querySelector("img")).toBeNull();
        });

        it("renders six empty numeric boxes inside a labelled group", () => {
            renderForm();

            expect(
                screen.getByRole("group", { name: "Verification code" }),
            ).toBeInTheDocument();
            expect(getBoxes()).toHaveLength(6);
            getBoxes().forEach((box) => {
                expect(box).toHaveValue("");
                expect(box).toHaveAttribute("inputmode", "numeric");
                expect(box).toHaveAttribute("pattern", "[0-9]*");
            });
        });

        it("lets the browser autofill the code from the first box only", () => {
            renderForm();

            expect(getBox(1)).toHaveAttribute("autocomplete", "one-time-code");
            expect(getBox(2)).toHaveAttribute("autocomplete", "off");
        });

        it("focuses the first box on load", () => {
            renderForm();

            expect(getBox(1)).toHaveFocus();
        });

        it("shows the delivery tips and perks", () => {
            renderForm();

            expect(screen.getByText("Almost there")).toBeInTheDocument();
            expect(
                screen.getByText("Your code is on its way to your inbox"),
            ).toBeInTheDocument();
            expect(screen.getByText("The code is valid for 10 minutes")).toBeInTheDocument();
            expect(screen.getByText(/check your spam or promotions folder/i)).toBeInTheDocument();
        });

        it("starts with a disabled submit button and no errors", () => {
            renderForm();

            expect(getSubmit()).toBeDisabled();
            expect(getSubmit()).toHaveTextContent("Verify email");
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("links back to signup and login", () => {
            renderForm();

            expect(screen.getByRole("link", { name: /sign up again/i })).toHaveAttribute(
                "href",
                "/auth/signup",
            );
            expect(screen.getByRole("link", { name: /back to login/i })).toHaveAttribute(
                "href",
                "/auth/login",
            );
        });
    });

    describe("missing email", () => {
        it("explains the problem instead of showing the code boxes", () => {
            renderForm("");

            expect(
                screen.getByRole("heading", { level: 1, name: "We need your email" }),
            ).toBeInTheDocument();
            expect(screen.queryByLabelText(/digit 1 of 6/i)).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: /resend code/i })).not.toBeInTheDocument();
        });

        it("sends the user back to signup or login", () => {
            renderForm("");

            expect(screen.getByRole("link", { name: /back to sign up/i })).toHaveAttribute(
                "href",
                "/auth/signup",
            );
            expect(screen.getByRole("link", { name: /log in/i })).toHaveAttribute(
                "href",
                "/auth/login",
            );
        });

        it("never calls the API", () => {
            renderForm("");

            expect(mockVerify).not.toHaveBeenCalled();
            expect(mockSend).not.toHaveBeenCalled();
        });
    });

    describe("typing the code", () => {
        it("stores a digit and moves focus to the next box", () => {
            renderForm();

            typeDigit(1, "4");

            expect(getBox(1)).toHaveValue("4");
            expect(getBox(2)).toHaveFocus();
        });

        it("ignores letters and symbols", () => {
            renderForm();

            typeDigit(1, "a");
            typeDigit(1, "-");

            expect(getBox(1)).toHaveValue("");
            expect(getBox(1)).toHaveFocus();
        });

        it("keeps only the newest digit when typing over a filled box", () => {
            renderForm();

            typeDigit(1, "4");
            typeDigit(1, "47");

            expect(getBox(1)).toHaveValue("7");
        });

        it("clears a box when its digit is deleted", () => {
            renderForm();

            typeDigit(1, "4");
            typeDigit(1, "");

            expect(getBox(1)).toHaveValue("");
        });

        it("keeps submit disabled until the sixth digit, which triggers verification", () => {
            mockVerify.mockReturnValue(new Promise(() => { }));
            renderForm();

            typeCode("12345");
            expect(getSubmit()).toBeDisabled();
            expect(mockVerify).not.toHaveBeenCalled();

            typeDigit(6, "6");
            expect(mockVerify).toHaveBeenCalledTimes(1);
        });

        it("spreads an autofilled code across all boxes", () => {
            renderForm();

            typeDigit(1, "123456");

            expect(getValues()).toBe("123456");
            expect(mockVerify).toHaveBeenCalledWith(EMAIL, "123456");
        });

        it("does not submit a partial autofill", () => {
            renderForm();

            typeDigit(1, "123");

            expect(getValues()).toBe("123");
            expect(getBox(4)).toHaveFocus();
            expect(mockVerify).not.toHaveBeenCalled();
        });
    });

    describe("keyboard navigation", () => {
        it("Backspace on an empty box clears the previous box and moves back", () => {
            renderForm();
            typeCode("12");
            expect(getBox(3)).toHaveFocus();

            fireEvent.keyDown(getBox(3), { key: "Backspace" });

            expect(getBox(2)).toHaveFocus();
            expect(getBox(2)).toHaveValue("");
            expect(getBox(1)).toHaveValue("1");
        });

        it("Backspace on a filled box leaves focus where it is", () => {
            renderForm();
            typeDigit(1, "9");
            getBox(1).focus();

            fireEvent.keyDown(getBox(1), { key: "Backspace" });

            expect(getBox(1)).toHaveFocus();
        });

        it("Backspace on the first empty box does nothing", () => {
            renderForm();

            fireEvent.keyDown(getBox(1), { key: "Backspace" });

            expect(getBox(1)).toHaveFocus();
        });

        it("arrow keys move between boxes and stop at the edges", () => {
            renderForm();

            fireEvent.keyDown(getBox(1), { key: "ArrowRight" });
            expect(getBox(2)).toHaveFocus();

            fireEvent.keyDown(getBox(2), { key: "ArrowLeft" });
            expect(getBox(1)).toHaveFocus();

            fireEvent.keyDown(getBox(1), { key: "ArrowLeft" });
            expect(getBox(1)).toHaveFocus();

            getBox(6).focus();
            fireEvent.keyDown(getBox(6), { key: "ArrowRight" });
            expect(getBox(6)).toHaveFocus();
        });
    });

    describe("pasting", () => {
        it("fills every box from a pasted code and verifies it", () => {
            renderForm();

            paste(1, "654321");

            expect(getValues()).toBe("654321");
            expect(mockVerify).toHaveBeenCalledWith(EMAIL, "654321");
        });

        it("strips spaces and dashes from a pasted code", () => {
            renderForm();

            paste(1, " 123 - 456 ");

            expect(getValues()).toBe("123456");
        });

        it("a full code pasted into a later box still fills everything", () => {
            renderForm();

            paste(4, "123456");

            expect(getValues()).toBe("123456");
        });

        it("fills from the current box when the paste is shorter", () => {
            renderForm();
            typeCode("12");

            paste(3, "34");

            expect(getValues()).toBe("1234");
            expect(getBox(5)).toHaveFocus();
            expect(mockVerify).not.toHaveBeenCalled();
        });

        it("ignores pastes with no digits", () => {
            renderForm();

            paste(1, "abcdef");

            expect(getValues()).toBe("");
        });

        it("ignores digits that do not fit after the last box", () => {
            renderForm();
            typeCode("1234");

            paste(5, "789");

            expect(getValues()).toBe("123478");
        });
    });

    describe("verifying", () => {
        it("verifies automatically when the sixth digit is typed", async () => {
            renderForm();

            typeCode("123456");

            await waitFor(() =>
                expect(mockVerify).toHaveBeenCalledWith(EMAIL, "123456"),
            );
            expect(mockToast.loading).toHaveBeenCalledWith("Verifying your code...");
        });

        it("never verifies twice for the same code", async () => {
            renderForm();

            typeCode("123456");
            await waitFor(() => expect(mockVerify).toHaveBeenCalled());

            expect(mockVerify).toHaveBeenCalledTimes(1);
        });

        it("shows a loading state and locks the form while waiting", async () => {
            mockVerify.mockReturnValue(new Promise(() => { }));
            renderForm();

            typeCode("123456");

            await waitFor(() => expect(getSubmit()).toHaveTextContent("Verifying..."));
            expect(getSubmit()).toBeDisabled();
            getBoxes().forEach((box) => expect(box).toBeDisabled());
            expect(getResend()).toBeDisabled();
        });

        it("confirms success and redirects home", async () => {
            renderForm();

            typeCode("123456");

            await waitFor(() =>
                expect(mockToast.success).toHaveBeenCalledWith(
                    "Email verified! Welcome to MrVeggies.",
                    { id: TOAST_ID, duration: 2000 },
                ),
            );
            expect(getSubmit()).toHaveTextContent("Email verified");
            getBoxes().forEach((box) => expect(box).toBeDisabled());

            await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/"));
            expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
        });

        it("cancels the pending redirect when unmounted", async () => {
            const clearSpy = vi.spyOn(window, "clearTimeout");
            const { unmount } = renderForm();

            typeCode("123456");
            await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
            clearSpy.mockClear();

            unmount();

            expect(clearSpy).toHaveBeenCalled();
            await new Promise((resolve) => setTimeout(resolve, 450));
            expect(mockRouter.replace).not.toHaveBeenCalled();
            clearSpy.mockRestore();
        });

        it("masks the email in the logs", async () => {
            renderForm();

            typeCode("123456");
            await waitFor(() => expect(mockToast.success).toHaveBeenCalled());

            expect(logSpy).toHaveBeenCalledWith(
                "[VerifyEmail] Verifying code for",
                "j***@example.com",
            );
            const everythingLogged = JSON.stringify([
                ...logSpy.mock.calls,
                ...errorSpy.mock.calls,
            ]);
            expect(everythingLogged).not.toContain(EMAIL);
        });
    });

    describe("failed verification", () => {
        it.each([
            ["invalid-code", /code doesn't match/i],
            ["expired-code", /code has expired/i],
            ["too-many-attempts", /too many incorrect attempts/i],
            ["network", /network error/i],
            ["unexpected-code", /something went wrong/i],
        ])("shows a clear message for %s", async (code, message) => {
            mockVerify.mockRejectedValue(codeError(code));
            renderForm();

            typeCode("123456");

            expect(await screen.findByRole("alert")).toHaveTextContent(message);
            expect(mockToast.error).toHaveBeenCalledWith(
                expect.stringMatching(message),
                { id: TOAST_ID },
            );
        });

        it("falls back to a generic message for errors without a code", async () => {
            mockVerify.mockRejectedValue(new Error("boom"));
            renderForm();

            typeCode("123456");

            expect(await screen.findByRole("alert")).toHaveTextContent(
                /something went wrong/i,
            );
        });

        it("clears the boxes, re-enables them and focuses the first one", async () => {
            mockVerify.mockRejectedValue(codeError("invalid-code"));
            renderForm();

            typeCode("123456");

            await waitFor(() => expect(getBox(1)).toBeEnabled());
            expect(getValues()).toBe("");
            await waitFor(() => expect(getBox(1)).toHaveFocus());
            expect(getSubmit()).toBeDisabled();
            expect(mockRouter.replace).not.toHaveBeenCalled();
        });

        it("marks the boxes invalid and links the error to the group", async () => {
            mockVerify.mockRejectedValue(codeError("invalid-code"));
            renderForm();

            typeCode("123456");

            await screen.findByRole("alert");
            getBoxes().forEach((box) =>
                expect(box).toHaveAttribute("aria-invalid", "true"),
            );
            expect(
                screen.getByRole("group", { name: "Verification code" }),
            ).toHaveAttribute("aria-describedby", "code-error");
        });

        it("clears the error as soon as the user edits the code", async () => {
            mockVerify.mockRejectedValue(codeError("invalid-code"));
            renderForm();
            typeCode("123456");
            await screen.findByRole("alert");
            await waitFor(() => expect(getBox(1)).toBeEnabled());

            typeDigit(1, "9");

            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
            getBoxes().forEach((box) =>
                expect(box).toHaveAttribute("aria-invalid", "false"),
            );
        });

        it("allows another attempt after a failure", async () => {
            mockVerify.mockRejectedValueOnce(codeError("invalid-code"));
            renderForm();
            typeCode("111111");
            await waitFor(() => expect(getBox(1)).toBeEnabled());

            typeCode("222222");

            await waitFor(() =>
                expect(mockVerify).toHaveBeenLastCalledWith(EMAIL, "222222"),
            );
            await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/"));
        });
    });

    describe("resending the code", () => {
        const tick = (seconds: number) => {
            for (let i = 0; i < seconds; i += 1) {
                act(() => {
                    vi.advanceTimersByTime(1000);
                });
            }
        };

        it("starts on a 30 second cooldown", () => {
            renderForm();

            expect(getResend()).toBeDisabled();
            expect(getResend()).toHaveTextContent("Resend code in 0:30");
        });

        it("counts down every second", () => {
            vi.useFakeTimers();
            renderForm();

            tick(1);
            expect(getResend()).toHaveTextContent("Resend code in 0:29");

            tick(9);
            expect(getResend()).toHaveTextContent("Resend code in 0:20");
        });

        it("enables the button once the cooldown ends", () => {
            vi.useFakeTimers();
            renderForm();

            tick(30);

            expect(getResend()).toBeEnabled();
            expect(getResend()).toHaveTextContent(/^Resend code$/);
        });

        it("does nothing while the cooldown is running", () => {
            renderForm();

            fireEvent.click(getResend());

            expect(mockSend).not.toHaveBeenCalled();
        });

        it("sends a new code, restarts the cooldown and resets the boxes", async () => {
            vi.useFakeTimers();
            renderForm();
            typeCode("123");
            tick(30);

            await act(async () => {
                fireEvent.click(getResend());
            });

            expect(mockSend).toHaveBeenCalledWith(EMAIL);
            expect(mockToast.success).toHaveBeenCalledWith(`New code sent to ${EMAIL}`);
            expect(getValues()).toBe("");
            expect(getBox(1)).toHaveFocus();
            expect(getResend()).toBeDisabled();
            expect(getResend()).toHaveTextContent("Resend code in 0:30");
        });

        it("clears a previous error when a new code is sent", async () => {
            vi.useFakeTimers();
            mockVerify.mockRejectedValue(codeError("expired-code"));
            renderForm();
            typeCode("123456");
            await act(async () => { });
            expect(screen.getByRole("alert")).toBeInTheDocument();
            tick(30);

            await act(async () => {
                fireEvent.click(getResend());
            });

            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("shows a sending state while the request is in flight", async () => {
            vi.useFakeTimers();
            mockSend.mockReturnValue(new Promise(() => { }));
            renderForm();
            tick(30);

            await act(async () => {
                fireEvent.click(getResend());
            });

            const button = screen.getByRole("button", { name: /sending/i });
            expect(button).toBeDisabled();
        });

        it("reports a failed resend and lets the user retry straight away", async () => {
            vi.useFakeTimers();
            mockSend.mockRejectedValue(codeError("rate-limited"));
            renderForm();
            tick(30);

            await act(async () => {
                fireEvent.click(getResend());
            });

            expect(mockToast.error).toHaveBeenCalledWith(
                expect.stringMatching(/wait a moment/i),
            );
            expect(mockToast.success).not.toHaveBeenCalled();
            expect(getResend()).toBeEnabled();
        });
    });
});