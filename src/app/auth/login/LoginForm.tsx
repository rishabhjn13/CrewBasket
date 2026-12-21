'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
    Apple,
    ArrowRight,
    Carrot,
    Croissant,
    Eye,
    EyeOff,
    Leaf,
    Loader2,
    Lock,
    Mail,
    Milk,
    Package,
    ShieldCheck,
    ShoppingBasket,
    Timer,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import styles from './page.module.css';
import AuthHeader from '@/components/layout/AuthHeader';
import {
    sendPasswordReset,
    signInWithEmail,
    signInWithGoogle,
} from '@/services/aws/auth';
import { fetchUserAttributes } from 'aws-amplify/auth';

const REDIRECT_AFTER_LOGIN = '/';
const REDIRECT_DELAY_MS = 350;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type LoginErrors = {
    email?: string;
    password?: string;
};

const FEATURES: { Icon: LucideIcon; label: string }[] = [
    { Icon: Timer, label: '10-minute doorstep delivery' },
    { Icon: Package, label: 'Packed and dispatched in under 120 seconds' },
    { Icon: Leaf, label: 'Farm-fresh produce, bakery & dairy' },
];

const SHOWCASE_CHIPS: {
    Icon: LucideIcon;
    x: string;
    y: string;
    rot: string;
    delay: string;
}[] = [
        { Icon: Apple, x: '8%', y: '10%', rot: '-10deg', delay: '0s' },
        { Icon: Carrot, x: '82%', y: '8%', rot: '8deg', delay: '0.8s' },
        { Icon: Milk, x: '10%', y: '84%', rot: '7deg', delay: '1.6s' },
        { Icon: Croissant, x: '80%', y: '82%', rot: '-8deg', delay: '0.4s' },
    ];

const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, '$1***$2');

function normalizeCognitoErrorCode(error: unknown): string {
    if (typeof error === 'object' && error !== null) {
        const name = 'name' in error ? String((error as { name?: unknown }).name) : '';
        switch (name) {
            case 'NotAuthorizedException':
            case 'UserNotFoundException':
                return 'auth/invalid-credential';
            case 'UserNotConfirmedException':
                return 'auth/user-not-confirmed';
            case 'InvalidParameterException':
                return 'auth/invalid-email';
            case 'TooManyRequestsException':
            case 'LimitExceededException':
                return 'auth/too-many-requests';
            case 'NetworkError':
                return 'auth/network-request-failed';
        }
        if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
            return (error as { code: string }).code;
        }
    }
    return 'unknown';
}

function getLoginErrorMessage(code: string): string {
    switch (code) {
        case 'auth/invalid-credential':
        case 'auth/user-not-found':
        case 'auth/wrong-password':
            return 'Invalid email or password. Please try again.';
        case 'auth/invalid-email':
            return 'That email address looks invalid.';
        case 'auth/user-disabled':
            return 'This account has been disabled. Please contact support.';
        case 'auth/too-many-requests':
            return 'Too many failed attempts. Please try again later.';
        case 'auth/network-request-failed':
            return 'Network error. Check your connection and try again.';
        default:
            return 'Failed to log in. Please try again.';
    }
}

function getGoogleErrorMessage(code: string): string {
    switch (code) {
        case 'auth/popup-blocked':
            return 'Your browser blocked the Google popup. Allow popups and try again.';
        case 'auth/account-exists-with-different-credential':
            return 'An account already exists with this email. Log in with your password instead.';
        case 'auth/network-request-failed':
            return 'Network error. Check your connection and try again.';
        default:
            return 'Google sign in failed. Please try again.';
    }
}

export default function LoginForm() {
    const router = useRouter();
    const redirectTimerRef = useRef<number | null>(null);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberDevice, setRememberDevice] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<LoginErrors>({});
    const [formError, setFormError] = useState('');

    useEffect(() => {
        return () => {
            if (redirectTimerRef.current !== null) {
                window.clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    const scheduleRedirect = (
        firstName: string | null | undefined,
        toastId: string,
        prefix = 'Welcome back'
    ) => {
        toast.success(firstName ? `${prefix}, ${firstName}!` : `${prefix}!`, {
            id: toastId,
            duration: 2000,
        });

        redirectTimerRef.current = window.setTimeout(() => {
            router.replace(REDIRECT_AFTER_LOGIN);
        }, REDIRECT_DELAY_MS);
    };

    const validate = (): LoginErrors => {
        const result: LoginErrors = {};
        const trimmedEmail = email.trim();

        if (!trimmedEmail) {
            result.email = 'Please enter your email address.';
        } else if (!EMAIL_REGEX.test(trimmedEmail)) {
            result.email = 'Enter a valid email like name@example.com.';
        }

        if (!password) {
            result.password = 'Please enter your password.';
        }

        return result;
    };

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setEmail(e.target.value);
        if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
        if (formError) setFormError('');
    };

    const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPassword(e.target.value);
        if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
        if (formError) setFormError('');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isLoading) return;

        setFormError('');
        const validationErrors = validate();
        setErrors(validationErrors);

        if (validationErrors.email || validationErrors.password) {
            toast.error(validationErrors.email ?? validationErrors.password ?? 'Please fix the errors.');
            document.getElementById(validationErrors.email ? 'email' : 'password')?.focus();
            return;
        }

        const cleanEmail = email.trim().toLowerCase();
        setIsLoading(true);
        const toastId = toast.loading('Logging you in...');

        try {
            const result = await signInWithEmail(cleanEmail, password);

            if (result?.nextStep?.signInStep === 'CONFIRM_SIGN_UP') {
                toast.success('Please verify your email to continue.', { id: toastId });
                router.replace(`/auth/verify?email=${encodeURIComponent(cleanEmail)}`);
                return;
            }

            const attributes = await fetchUserAttributes().catch(() => ({} as Record<string, string | undefined>));
            const firstName = attributes.name?.split(' ')[0];
            scheduleRedirect(firstName, toastId, 'Welcome back');
        } catch (err) {
            const code = normalizeCognitoErrorCode(err);
            if (code === 'auth/user-not-confirmed') {
                toast.success('Please verify your email to continue.', { id: toastId });
                router.replace(`/auth/verify?email=${encodeURIComponent(cleanEmail)}`);
                return;
            }

            console.error('[Login] Cognito login failed:', code);
            const message = getLoginErrorMessage(code);
            setFormError(message);
            toast.error(message, { id: toastId });
            setIsLoading(false);
        }
    };

    const handleGoogleLogin = async () => {
        if (isLoading) return;

        setIsLoading(true);
        setFormError('');
        const toastId = toast.loading('Opening Google...');

        try {
            await signInWithGoogle();
        } catch (err) {
            const code = normalizeCognitoErrorCode(err);
            console.error('[Login] Google sign in failed:', code);

            if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
                toast.dismiss(toastId);
            } else {
                const message = getGoogleErrorMessage(code);
                setFormError(message);
                toast.error(message, { id: toastId });
            }
            setIsLoading(false);
        }
    };

    const handleForgotPassword = async () => {
        if (isLoading) return;

        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
            setErrors((prev) => ({ ...prev, email: 'Enter your email above to reset your password.' }));
            toast.error('Enter your email above to reset your password.');
            document.getElementById('email')?.focus();
            return;
        }

        const toastId = toast.loading('Sending reset link...');
        try {
            await sendPasswordReset(cleanEmail);
            toast.success('If an account exists for this email, a reset link is on its way.', { id: toastId });
        } catch (err) {
            const code = normalizeCognitoErrorCode(err);
            console.error('[Login] Password reset failed:', code, maskEmail(cleanEmail));
            const message =
                code === 'auth/too-many-requests'
                    ? 'Too many requests. Please try again later.'
                    : code === 'auth/network-request-failed'
                        ? 'Network error. Check your connection and try again.'
                        : code === 'auth/invalid-email'
                            ? 'That email address looks invalid.'
                            : 'Could not send the reset link. Please try again.';
            toast.error(message, { id: toastId });
        }
    };

    const fieldClass = (error?: string) =>
        error ? `${styles.phoneField} ${styles.fieldError}` : styles.phoneField;

    return (
        <div className={styles.page}>
            <AuthHeader variant="login" />
            <div className={styles.container}>
                <div className={styles.shell}>
                    {/* ── Showcase ── */}
                    <section className={styles.showcasePanel}>
                        <div className={styles.showcaseDecor} aria-hidden="true">
                            {SHOWCASE_CHIPS.map(({ Icon, x, y, rot, delay }, i) => (
                                <div
                                    key={i}
                                    className={styles.showcaseChip}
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

                        <div className={styles.showcaseContent}>
                            <div className={styles.showcaseLogo} aria-hidden="true">
                                <Zap size={30} strokeWidth={2.2} />
                            </div>
                            <h2 className={styles.showcaseTitle}>
                                Farm-fresh groceries at lightning pace.
                            </h2>
                            <p className={styles.showcaseSubtitle}>
                                From bakery loaves to fresh dairy &amp; produce, packed and
                                dispatched in under 120 seconds.
                            </p>

                            <ul className={styles.featureList} role="list">
                                {FEATURES.map(({ Icon, label }) => (
                                    <li key={label} className={styles.feature}>
                                        <span className={styles.featureIcon}>
                                            <Icon size={17} strokeWidth={2.2} />
                                        </span>
                                        {label}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>

                    {/* ── Form ── */}
                    <section className={styles.formPanel}>
                        <div className={styles.card}>
                            <div className={styles.header}>
                                <div className={styles.logo} aria-hidden="true">
                                    <ShoppingBasket size={28} strokeWidth={2.2} />
                                </div>
                                <h1 className={styles.title}>Welcome Back</h1>
                                <p className={styles.subtitle}>
                                    Login to access your saved addresses, past orders, and
                                    instant 10-minute delivery.
                                </p>
                            </div>

                            <form className={styles.form} onSubmit={handleSubmit} noValidate>
                                <div className={styles.inputGroup}>
                                    <label className={styles.label} htmlFor="email">
                                        Email Address
                                    </label>

                                    <div className={fieldClass(errors.email)}>
                                        <Mail className={styles.fieldIcon} size={18} strokeWidth={2.2} aria-hidden="true" />
                                        <input
                                            id="email"
                                            name="email"
                                            type="email"
                                            autoComplete="email"
                                            placeholder="Enter your email"
                                            className={styles.phoneInput}
                                            value={email}
                                            onChange={handleEmailChange}
                                            aria-invalid={Boolean(errors.email)}
                                            aria-describedby={errors.email ? 'email-error' : undefined}
                                            disabled={isLoading}
                                        />
                                    </div>
                                    {errors.email && (
                                        <p className={styles.error} id="email-error" role="alert">
                                            {errors.email}
                                        </p>
                                    )}
                                </div>

                                <div className={styles.inputGroup}>
                                    <label className={styles.label} htmlFor="password">
                                        Password
                                    </label>

                                    <div className={fieldClass(errors.password)}>
                                        <Lock className={styles.fieldIcon} size={18} strokeWidth={2.2} aria-hidden="true" />
                                        <input
                                            id="password"
                                            name="password"
                                            type={showPassword ? 'text' : 'password'}
                                            autoComplete="current-password"
                                            placeholder="Enter your password"
                                            className={styles.phoneInput}
                                            value={password}
                                            onChange={handlePasswordChange}
                                            aria-invalid={Boolean(errors.password)}
                                            aria-describedby={errors.password ? 'password-error' : undefined}
                                            disabled={isLoading}
                                        />
                                        <button
                                            type="button"
                                            className={styles.iconToggle}
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            disabled={isLoading}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        >
                                            {showPassword ? (
                                                <EyeOff size={18} strokeWidth={2.2} />
                                            ) : (
                                                <Eye size={18} strokeWidth={2.2} />
                                            )}
                                        </button>
                                    </div>
                                    {errors.password && (
                                        <p className={styles.error} id="password-error" role="alert">
                                            {errors.password}
                                        </p>
                                    )}
                                    {formError && (
                                        <p className={styles.error} role="alert">
                                            {formError}
                                        </p>
                                    )}
                                </div>

                                <div className={styles.checkboxRow}>
                                    <label className={styles.checkboxLabel} htmlFor="rememberDevice">
                                        <input
                                            id="rememberDevice"
                                            type="checkbox"
                                            className={styles.checkbox}
                                            checked={rememberDevice}
                                            onChange={(e) => setRememberDevice(e.target.checked)}
                                            disabled={isLoading}
                                        />
                                        Remember this device
                                    </label>
                                    <button
                                        type="button"
                                        className={styles.link}
                                        onClick={handleForgotPassword}
                                        disabled={isLoading}
                                    >
                                        Forgot password?
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    className={styles.submitBtn}
                                    disabled={isLoading}
                                >
                                    {isLoading ? (
                                        <>
                                            <Loader2 className={styles.spin} size={18} strokeWidth={2.4} />
                                            Logging in...
                                        </>
                                    ) : (
                                        <>
                                            Log In
                                            <ArrowRight size={18} strokeWidth={2.4} />
                                        </>
                                    )}
                                </button>
                            </form>

                            <div className={styles.divider}>or quick login with</div>

                            <div className={`${styles.providerGrid} ${styles.providerGridSingle}`}>
                                <button
                                    type="button"
                                    className={styles.googleBtn}
                                    onClick={handleGoogleLogin}
                                    disabled={isLoading}
                                >
                                    <span className={styles.googleIcon}>
                                        <svg viewBox="0 0 24 24" aria-hidden="true">
                                            <path
                                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                                fill="#4285F4"
                                            />
                                            <path
                                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                                fill="#34A853"
                                            />
                                            <path
                                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                                                fill="#FBBC05"
                                            />
                                            <path
                                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                                                fill="#EA4335"
                                            />
                                        </svg>
                                    </span>
                                    Continue with Google
                                </button>
                            </div>

                            <div className={styles.securityFooter}>
                                <span className={styles.securityNote}>
                                    <ShieldCheck size={15} strokeWidth={2.3} aria-hidden="true" />
                                    Secure 256-bit encrypted authentication
                                </span>
                                <Link className={styles.helpLink} href="/support">
                                    Trouble logging in? Get help
                                </Link>
                            </div>

                            <p className={styles.footer}>
                                Don&apos;t have an account? <Link href="/auth/signup">Sign up</Link>
                            </p>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}