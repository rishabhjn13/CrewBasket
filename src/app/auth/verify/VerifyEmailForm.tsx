'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    BadgeCheck,
    Clock,
    Inbox,
    KeyRound,
    Loader2,
    Mail,
    MailCheck,
    MailQuestion,
    RefreshCw,
    ShieldCheck,
    ShoppingBasket,
    type LucideIcon,
} from 'lucide-react';
import shared from '../login/page.module.css';
import styles from './VerifyEmail.module.css';
import AuthHeader from '@/components/layout/AuthHeader';
import { sendEmailCode, verifyEmailCode, type EmailCodeErrorCode } from '@/services/aws/emailVerification'
import { maskEmail } from '@/lib/format';

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;
const REDIRECT_AFTER_VERIFY = '/';
const REDIRECT_DELAY_MS = 350;

const ERROR_MESSAGES: Record<EmailCodeErrorCode, string> = {
    'invalid-code': "That code doesn't match. Check your email and try again.",
    'expired-code': 'This code has expired. Request a new one below.',
    'too-many-attempts': 'Too many incorrect attempts. Request a new code to continue.',
    'rate-limited': 'Please wait a moment before requesting another code.',
    network: 'Network error. Check your connection and try again.',
    unknown: 'Something went wrong. Please try again.',
};

const FEATURES: { Icon: LucideIcon; label: string; highlight?: boolean }[] = [
    { Icon: Mail, label: 'Your code is on its way to your inbox', highlight: true },
    { Icon: Clock, label: 'The code is valid for 10 minutes' },
    { Icon: Inbox, label: 'Not there? Check spam or promotions' },
    { Icon: ShieldCheck, label: 'We will never ask you to share this code' },
];

const SHOWCASE_CHIPS: {
    Icon: LucideIcon;
    x: string;
    y: string;
    rot: string;
    delay: string;
}[] = [
        { Icon: Mail, x: '8%', y: '8%', rot: '-10deg', delay: '0s' },
        { Icon: KeyRound, x: '82%', y: '6%', rot: '8deg', delay: '0.8s' },
        { Icon: Inbox, x: '8%', y: '88%', rot: '7deg', delay: '1.6s' },
        { Icon: ShieldCheck, x: '82%', y: '86%', rot: '-8deg', delay: '0.4s' },
    ];

function createEmptyDigits(): string[] {
    return Array<string>(CODE_LENGTH).fill('');
}

function formatCountdown(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
}

function getErrorMessage(error: unknown): string {
    const code =
        typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code: unknown }).code)
            : 'unknown';

    return ERROR_MESSAGES[code as EmailCodeErrorCode] ?? ERROR_MESSAGES.unknown;
}

export interface VerifyEmailFormProps {
    /** Address the code was sent to (from the `?email=` query param). */
    email: string;
}

export default function VerifyEmailForm({ email }: VerifyEmailFormProps) {
    const router = useRouter();
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
    const redirectTimerRef = useRef<number | null>(null);
    const pendingFocusRef = useRef(false);

    const [digits, setDigits] = useState<string[]>(createEmptyDigits);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [isVerified, setIsVerified] = useState(false);
    // A code was just emailed during signup, so resending starts on cooldown
    const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

    const isLocked = isLoading || isVerified;
    const isComplete = digits.every(Boolean);

    function focusInput(index: number) {
        inputRefs.current[index]?.focus();
    }

    useEffect(() => {
        return () => {
            if (redirectTimerRef.current !== null) {
                window.clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (email) inputRefs.current[0]?.focus();
    }, [email]);

    // Inputs are disabled while verifying, so focus requested by a failed attempt waits for them to re-enable
    useEffect(() => {
        if (!isLoading && pendingFocusRef.current) {
            inputRefs.current[0]?.focus();
            pendingFocusRef.current = false;
        }
    }, [isLoading]);

    useEffect(() => {
        if (cooldown <= 0) return;
        const timerId = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
        return () => window.clearTimeout(timerId);
    }, [cooldown]);

    async function submitCode(code: string) {
        if (isLoading || isVerified || code.length !== CODE_LENGTH) return;

        console.log('[VerifyEmail] Verifying code for', maskEmail(email));

        setError('');
        setIsLoading(true);
        const toastId = toast.loading('Verifying your code...');

        try {
            await verifyEmailCode(email, code);
            console.log('[VerifyEmail] Email verified for', maskEmail(email));
            setIsVerified(true);
            setIsLoading(false);
            toast.success('Email verified! Welcome to MrVeggies.', { id: toastId, duration: 2000 });

            redirectTimerRef.current = window.setTimeout(() => {
                router.replace(REDIRECT_AFTER_VERIFY);
                router.refresh();
            }, REDIRECT_DELAY_MS);
        } catch (caught) {
            console.error('[VerifyEmail] Verification failed:', caught);
            const message = getErrorMessage(caught);
            setError(message);
            setDigits(createEmptyDigits());
            pendingFocusRef.current = true;
            toast.error(message, { id: toastId });
            setIsLoading(false);
        }
    }

    function fillFrom(start: number, chars: string) {
        const next = [...digits];
        chars
            .split('')
            .slice(0, CODE_LENGTH - start)
            .forEach((char, offset) => {
                next[start + offset] = char;
            });

        setDigits(next);
        focusInput(Math.min(start + chars.length, CODE_LENGTH - 1));

        if (next.every(Boolean)) {
            void submitCode(next.join(''));
        }
    }

    function handleChange(index: number, event: React.ChangeEvent<HTMLInputElement>) {
        const cleaned = event.target.value.replace(/\D/g, '');

        if (error) setError('');

        if (cleaned === '') {
            setDigits((prev) => prev.map((digit, i) => (i === index ? '' : digit)));
            return;
        }

        // Typing over a filled box gives two characters, keep the newest.
        // More characters means autofill or paste, spread them across the boxes.
        const chars = digits[index] && cleaned.length === 2 ? cleaned.slice(-1) : cleaned;
        fillFrom(index, chars);
    }

    function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'Backspace' && !digits[index] && index > 0) {
            event.preventDefault();
            setDigits((prev) => prev.map((digit, i) => (i === index - 1 ? '' : digit)));
            focusInput(index - 1);
        } else if (event.key === 'ArrowLeft' && index > 0) {
            event.preventDefault();
            focusInput(index - 1);
        } else if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
            event.preventDefault();
            focusInput(index + 1);
        }
    }

    function handlePaste(index: number, event: React.ClipboardEvent<HTMLInputElement>) {
        event.preventDefault();
        const cleaned = event.clipboardData.getData('text').replace(/\D/g, '');
        if (!cleaned) return;

        if (error) setError('');
        // A full code always replaces everything, a shorter one fills from the current box
        fillFrom(cleaned.length >= CODE_LENGTH ? 0 : index, cleaned.slice(0, CODE_LENGTH));
    }

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        void submitCode(digits.join(''));
    }

    async function handleResend() {
        if (cooldown > 0 || isResending || isLocked) return;

        console.log('[VerifyEmail] Requesting a new code for', maskEmail(email));
        setIsResending(true);

        try {
            await sendEmailCode(email);
            toast.success(`New code sent to ${email}`);
            setCooldown(RESEND_COOLDOWN_SECONDS);
            setDigits(createEmptyDigits());
            setError('');
            focusInput(0);
        } catch (caught) {
            console.error('[VerifyEmail] Resend failed:', caught);
            toast.error(getErrorMessage(caught));
        } finally {
            setIsResending(false);
        }
    }

    return (
        <div className={shared.page}>
            <AuthHeader variant="register" />
            <main className={shared.container}>
                <div className={shared.shell}>
                    {/* ── Showcase ── */}
                    <section className={shared.showcasePanel}>
                        <div className={shared.showcaseDecor} aria-hidden="true">
                            {SHOWCASE_CHIPS.map(({ Icon, x, y, rot, delay }, i) => (
                                <div
                                    key={i}
                                    className={shared.showcaseChip}
                                    style={
                                        {
                                            '--x': x,
                                            '--y': y,
                                            '--rot': rot,
                                            '--delay': delay,
                                        } as React.CSSProperties
                                    }
                                >
                                    <Icon size={22} strokeWidth={1.9} />
                                </div>
                            ))}
                        </div>

                        <div className={shared.showcaseContent}>
                            <div className={shared.showcaseLogo} aria-hidden="true">
                                <MailCheck size={30} strokeWidth={2.2} />
                            </div>
                            <span className={shared.showcaseTag}>
                                <KeyRound size={14} strokeWidth={2.4} aria-hidden="true" />
                                Almost there
                            </span>
                            <h2 className={shared.showcaseTitle}>
                                One quick step to secure your account.
                            </h2>
                            <p className={shared.showcaseSubtitle}>
                                We confirm every email before your first order, so your
                                receipts and delivery updates always reach you.
                            </p>

                            <ul className={shared.featureList} role="list">
                                {FEATURES.map(({ Icon, label, highlight }) => (
                                    <li
                                        key={label}
                                        className={`${shared.feature} ${highlight ? shared.featureHighlight : ''}`}
                                    >
                                        <span className={shared.featureIcon}>
                                            <Icon size={17} strokeWidth={2.2} />
                                        </span>
                                        {label}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>

                    {/* ── Form ── */}
                    <section className={shared.formPanel}>
                        <div className={shared.card}>
                            {email ? (
                                <>
                                    <header className={shared.header}>
                                        <div className={shared.logo} aria-hidden="true">
                                            <ShoppingBasket size={28} strokeWidth={2.2} />
                                        </div>
                                        <h1 className={shared.title}>Verify your email</h1>
                                        <p className={shared.subtitle}>
                                            Enter the 6-digit code we sent to{' '}
                                            <strong className={styles.emailText}>{email}</strong>.
                                        </p>
                                    </header>

                                    <form className={shared.form} onSubmit={handleSubmit} noValidate>
                                        <div
                                            className={styles.codeGroup}
                                            role="group"
                                            aria-labelledby="code-label"
                                            aria-describedby={error ? 'code-error' : undefined}
                                        >
                                            <span className={shared.label} id="code-label">
                                                Verification code
                                            </span>
                                            <div className={`${styles.otpRow} ${error ? styles.shake : ''}`}>
                                                {digits.map((digit, index) => {
                                                    const classNames = [styles.otpInput];
                                                    if (digit) classNames.push(styles.otpFilled);
                                                    if (error) classNames.push(styles.otpError);
                                                    if (isVerified) classNames.push(styles.otpVerified);

                                                    return (
                                                        <input
                                                            key={index}
                                                            ref={(node) => {
                                                                inputRefs.current[index] = node;
                                                            }}
                                                            className={classNames.join(' ')}
                                                            type="text"
                                                            inputMode="numeric"
                                                            pattern="[0-9]*"
                                                            autoComplete={index === 0 ? 'one-time-code' : 'off'}
                                                            aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
                                                            aria-invalid={Boolean(error)}
                                                            value={digit}
                                                            onChange={(event) => handleChange(index, event)}
                                                            onKeyDown={(event) => handleKeyDown(index, event)}
                                                            onPaste={(event) => handlePaste(index, event)}
                                                            onFocus={(event) => event.target.select()}
                                                            disabled={isLocked}
                                                        />
                                                    );
                                                })}
                                            </div>
                                            {error && (
                                                <p className={styles.codeError} id="code-error" role="alert">
                                                    <AlertCircle size={15} strokeWidth={2.3} aria-hidden="true" />
                                                    {error}
                                                </p>
                                            )}
                                        </div>

                                        <p className={styles.tip}>
                                            <Inbox size={16} strokeWidth={2.2} aria-hidden="true" />
                                            Can&apos;t find it? Check your spam or promotions folder. The code
                                            expires in 10 minutes.
                                        </p>

                                        <button
                                            className={shared.submitBtn}
                                            type="submit"
                                            disabled={!isComplete || isLocked}
                                        >
                                            {isVerified ? (
                                                <>
                                                    <BadgeCheck size={18} strokeWidth={2.4} />
                                                    Email verified
                                                </>
                                            ) : isLoading ? (
                                                <>
                                                    <Loader2 className={shared.spin} size={18} strokeWidth={2.4} />
                                                    Verifying...
                                                </>
                                            ) : (
                                                <>
                                                    Verify email
                                                    <ArrowRight size={18} strokeWidth={2.4} />
                                                </>
                                            )}
                                        </button>
                                    </form>

                                    <p className={styles.resendRow}>
                                        <span>Didn&apos;t get the code?</span>
                                        <button
                                            className={`${shared.link} ${shared.linkWithIcon}`}
                                            type="button"
                                            onClick={handleResend}
                                            disabled={cooldown > 0 || isResending || isLocked}
                                        >
                                            {isResending ? (
                                                <>
                                                    <Loader2 className={shared.spin} size={15} strokeWidth={2.4} aria-hidden="true" />
                                                    Sending...
                                                </>
                                            ) : (
                                                <>
                                                    <RefreshCw size={15} strokeWidth={2.4} aria-hidden="true" />
                                                    {cooldown > 0 ? (
                                                        <>
                                                            Resend code in{' '}
                                                            <span className={styles.countdown}>
                                                                {formatCountdown(cooldown)}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        'Resend code'
                                                    )}
                                                </>
                                            )}
                                        </button>
                                    </p>

                                    <div className={shared.securityFooter}>
                                        <span className={shared.securityNote}>
                                            <ShieldCheck size={15} strokeWidth={2.3} aria-hidden="true" />
                                            256-bit encrypted and privacy protected
                                        </span>
                                    </div>

                                    <p className={shared.footer}>
                                        Wrong email? <Link href="/auth/signup">Sign up again</Link>
                                        {' · '}
                                        <Link href="/auth/login">Back to login</Link>
                                    </p>
                                </>
                            ) : (
                                <div className={styles.emptyState}>
                                    <header className={shared.header}>
                                        <div className={shared.logo} aria-hidden="true">
                                            <MailQuestion size={28} strokeWidth={2.2} />
                                        </div>
                                        <h1 className={shared.title}>We need your email</h1>
                                        <p className={shared.subtitle}>
                                            This page opens after you sign up, but we couldn&apos;t tell which
                                            email to verify. Start again and we will send you a new code.
                                        </p>
                                    </header>

                                    <Link
                                        className={`${shared.submitBtn} ${styles.submitLink}`}
                                        href="/auth/signup"
                                    >
                                        <ArrowLeft size={18} strokeWidth={2.4} aria-hidden="true" />
                                        Back to sign up
                                    </Link>

                                    <p className={shared.footer}>
                                        Already verified? <Link href="/auth/login">Log in</Link>
                                    </p>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </main>
        </div>
    );
}