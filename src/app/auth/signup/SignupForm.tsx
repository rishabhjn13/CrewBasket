'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import {
    Apple,
    ArrowRight,
    Carrot,
    Croissant,
    Eye,
    EyeOff,
    Gift,
    Leaf,
    Loader2,
    Lock,
    Mail,
    Milk,
    Minus,
    Package,
    Phone,
    Plus,
    ShieldCheck,
    ShoppingBasket,
    Tag,
    Timer,
    User,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import styles from '../login/page.module.css';
import AuthHeader from '@/components/layout/AuthHeader';
import { signUpWithEmail } from '@/services/aws/auth';
import type {
    SignupFieldName,
    SignupFormErrors,
    SignupFormTouched,
    SignupFormValues,
    SignupPayload,
} from '@/types/auth';
import {
    ALL_SIGNUP_FIELDS_TOUCHED,
    SIGNUP_FIELD_ORDER,
    validateSignupField,
    validateSignupForm,
} from '@/lib/validation/signup';
import { buildSignupPayload, EMPTY_SIGNUP_VALUES } from '@/lib/auth/signup';
import { getAuthErrorMessage, getErrorCode } from '@/lib/auth/errors';
import { maskEmail } from '@/lib/format';

const REDIRECT_AFTER_SIGNUP = '/';
const REDIRECT_DELAY_MS = 350;

const FEATURES: { Icon: LucideIcon; label: string; highlight?: boolean }[] = [
    { Icon: Tag, label: 'Flat ₹100 off your first 3 orders', highlight: true },
    { Icon: Timer, label: 'Delivered in 8-12 minutes' },
    { Icon: Package, label: 'Wholesale prices on 5,000+ essentials' },
    { Icon: Leaf, label: 'Quality checked, from farm to doorstep' },
];

const SHOWCASE_CHIPS: {
    Icon: LucideIcon;
    x: string;
    y: string;
    rot: string;
    delay: string;
}[] = [
        { Icon: Apple, x: '8%', y: '8%', rot: '-10deg', delay: '0s' },
        { Icon: Carrot, x: '82%', y: '6%', rot: '8deg', delay: '0.8s' },
        { Icon: Milk, x: '8%', y: '88%', rot: '7deg', delay: '1.6s' },
        { Icon: Croissant, x: '82%', y: '86%', rot: '-8deg', delay: '0.4s' },
    ];

function normalizeCognitoSignupError(error: unknown): string {
    const raw =
        typeof error === 'object' && error !== null
            ? ('name' in error && typeof (error as { name?: unknown }).name === 'string' && (error as { name: string }).name !== 'Error'
                ? (error as { name: string }).name
                : 'code' in error && typeof (error as { code?: unknown }).code === 'string'
                    ? (error as { code: string }).code
                    : '')
            : '';

    switch (raw) {
        case 'UsernameExistsException':
            return 'auth/email-already-in-use';
        case 'InvalidPasswordException':
            return 'auth/weak-password';
        case 'InvalidParameterException':
            return 'auth/invalid-email';
        case 'TooManyRequestsException':
        case 'LimitExceededException':
            return 'auth/too-many-requests';
        default:
            return getErrorCode(error);
    }
}
export default function SignupForm() {
    const router = useRouter();
    const redirectTimerRef = useRef<number | null>(null);
    const pendingFocusRef = useRef<string | null>(null);

    const [values, setValues] = useState<SignupFormValues>(EMPTY_SIGNUP_VALUES);
    const [errors, setErrors] = useState<SignupFormErrors>({});
    const [touched, setTouched] = useState<SignupFormTouched>({});
    const [showPassword, setShowPassword] = useState(false);
    const [showReferral, setShowReferral] = useState(false);
    const [whatsappConsent, setWhatsappConsent] = useState(true); 
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        return () => {
            if (redirectTimerRef.current !== null) {
                window.clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    // Inputs are disabled while loading, so focus requested by a failed request waits for them to re-enable
    useEffect(() => {
        if (!isLoading && pendingFocusRef.current) {
            document.getElementById(pendingFocusRef.current)?.focus();
            pendingFocusRef.current = null;
        }
    }, [isLoading]);

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const name = event.target.name as SignupFieldName;
        let value = event.target.value;

        if (name === 'mobileNumber') {
            value = value.replace(/\D/g, '').slice(0, 10);
        }

        setValues((prev) => ({ ...prev, [name]: value }));

        if (touched[name]) {
            setErrors((prev) => ({ ...prev, [name]: validateSignupField(name, value, showReferral) }));
        }
    };

    const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
        const name = event.target.name as SignupFieldName;
        setTouched((prev) => ({ ...prev, [name]: true }));

        const message = validateSignupField(name, values[name], showReferral);
        setErrors((prev) => ({ ...prev, [name]: message }));

        if (message) {
            console.warn(`[Signup] Validation failed on "${name}": ${message}`);
        }
    };

    const toggleReferral = () => {
        const next = !showReferral;
        setShowReferral(next);

        if (!next) {
            setValues((prev) => ({ ...prev, referralCode: '' }));
            setErrors((prev) => ({ ...prev, referralCode: '' }));
            setTouched((prev) => ({ ...prev, referralCode: false }));
        }
    };

    const initiateRequest = async (payload: SignupPayload) => {
        console.log('[Signup] Creating Cognito account for', maskEmail(payload.email));
        try {
            const result = await signUpWithEmail({
                ...payload,
                mobileNumber: payload.mobileNumber ? `+91${payload.mobileNumber}` : null,
            });
            console.log('[Signup] Cognito account created, userId:', result.userId);
            return result;
        } catch (error) {
            const code = normalizeCognitoSignupError(error);
            console.error('[Signup] Cognito signup failed:', code, error);
            throw Object.assign(new Error(getAuthErrorMessage(code)), { code });
        }
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isLoading) return;

        console.log('[Signup] Form submitted, running validation...');

        setTouched(ALL_SIGNUP_FIELDS_TOUCHED);

        const validationErrors = validateSignupForm(values, showReferral);
        setErrors(validationErrors);

        const invalidFields = SIGNUP_FIELD_ORDER.filter((field) => validationErrors[field]);
        if (invalidFields.length > 0) {
            const firstInvalid = invalidFields[0];
            console.error('[Signup] Validation failed:', validationErrors);
            toast.error(
                invalidFields.length === 1
                    ? (validationErrors[firstInvalid] as string)
                    : `Please fix ${invalidFields.length} fields to continue.`
            );
            document.getElementById(firstInvalid)?.focus();
            return;
        }

        const payload = buildSignupPayload(values, {
            referralEnabled: showReferral,
            whatsappConsent,
        });

        if (whatsappConsent && !payload.mobileNumber) {
            console.warn('[Signup] WhatsApp consent ticked but no mobile number given; consent ignored.');
        }

        setIsLoading(true);
        const toastId = toast.loading('Creating your account...');

        try {
            const result = await initiateRequest(payload);
            console.log('[Signup] Signup succeeded for', maskEmail(payload.email));

            if (!result.isSignUpComplete) {
                toast.success('Verification code sent! Check your email.', {
                    id: toastId,
                    duration: 2000,
                });
                redirectTimerRef.current = window.setTimeout(() => {
                    router.replace(`/auth/verify?email=${encodeURIComponent(payload.email)}`);
                }, REDIRECT_DELAY_MS);
                return;
            }

            toast.success(`Account created! Welcome, ${payload.fullName.split(' ')[0]}.`, {
                id: toastId,
                duration: 2000,
            });

            redirectTimerRef.current = window.setTimeout(() => {
                router.replace(REDIRECT_AFTER_SIGNUP);
                router.refresh();
            }, REDIRECT_DELAY_MS);
        } catch (error) {
            console.error('[Signup] Signup request failed:', error);
            if (getErrorCode(error) === 'auth/email-already-in-use') {
                setErrors((prev) => ({ ...prev, email: 'This email is already registered.' }));
                pendingFocusRef.current = 'email';
            }
            const message =
                error instanceof Error && error.message
                    ? error.message
                    : 'Something went wrong. Please try again.';
            toast.error(message, { id: toastId });
            setIsLoading(false);
        }
    };

    const fieldClass = (name: SignupFieldName) =>
        touched[name] && errors[name]
            ? `${styles.phoneField} ${styles.fieldError}`
            : styles.phoneField;

    return (
        <div className={styles.page}>
            <AuthHeader variant="register" />
            <main className={styles.container}>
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
                            <span className={styles.showcaseTag}>
                                <Gift size={14} strokeWidth={2.4} aria-hidden="true" />
                                New user special
                            </span>
                            <h2 className={styles.showcaseTitle}>
                                Fresh groceries at your door in 10 minutes.
                            </h2>
                            <p className={styles.showcaseSubtitle}>
                                Join MrVeggies for farm-fresh produce, everyday essentials,
                                and a little more time back in your day.
                            </p>

                            <ul className={styles.featureList} role="list">
                                {FEATURES.map(({ Icon, label, highlight }) => (
                                    <li
                                        key={label}
                                        className={`${styles.feature} ${highlight ? styles.featureHighlight : ''}`}
                                    >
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
                            <header className={styles.header}>
                                <div className={styles.logo} aria-hidden="true">
                                    <ShoppingBasket size={28} strokeWidth={2.2} />
                                </div>
                                <h1 className={styles.title}>Create your account</h1>
                                <p className={styles.subtitle}>
                                    A quick 30-second setup to get your first delivery moving.
                                </p>
                            </header>

                            <form className={styles.form} onSubmit={handleSubmit} noValidate>
                                <div className={styles.inputGroup}>
                                    <label className={styles.label} htmlFor="fullName">Full name</label>
                                    <div className={fieldClass('fullName')}>
                                        <User className={styles.fieldIcon} size={18} strokeWidth={2.2} aria-hidden="true" />
                                        <input
                                            className={styles.phoneInput}
                                            id="fullName"
                                            name="fullName"
                                            type="text"
                                            autoComplete="name"
                                            placeholder="e.g. John Doe"
                                            value={values.fullName}
                                            onChange={handleChange}
                                            onBlur={handleBlur}
                                            aria-invalid={Boolean(touched.fullName && errors.fullName)}
                                            aria-describedby={errors.fullName ? 'fullName-error' : undefined}
                                            disabled={isLoading}
                                            required
                                        />
                                    </div>
                                    {touched.fullName && errors.fullName && (
                                        <p className={styles.error} id="fullName-error" role="alert">{errors.fullName}</p>
                                    )}
                                </div>

                                <div className={styles.inputGroup}>
                                    <label className={styles.label} htmlFor="email">Email address</label>
                                    <div className={fieldClass('email')}>
                                        <Mail className={styles.fieldIcon} size={18} strokeWidth={2.2} aria-hidden="true" />
                                        <input
                                            className={styles.phoneInput}
                                            id="email"
                                            name="email"
                                            type="email"
                                            autoComplete="email"
                                            placeholder="name@example.com"
                                            value={values.email}
                                            onChange={handleChange}
                                            onBlur={handleBlur}
                                            aria-invalid={Boolean(touched.email && errors.email)}
                                            aria-describedby={errors.email ? 'email-error' : undefined}
                                            disabled={isLoading}
                                            required
                                        />
                                    </div>
                                    <p className={styles.hint}>For sign-in, tax invoices and order receipts.</p>
                                    {touched.email && errors.email && (
                                        <p className={styles.error} id="email-error" role="alert">{errors.email}</p>
                                    )}
                                </div>

                                <div className={styles.inputGroup}>
                                    <label className={styles.label} htmlFor="password">Password</label>
                                    <div className={fieldClass('password')}>
                                        <Lock className={styles.fieldIcon} size={18} strokeWidth={2.2} aria-hidden="true" />
                                        <input
                                            className={styles.phoneInput}
                                            id="password"
                                            name="password"
                                            type={showPassword ? 'text' : 'password'}
                                            autoComplete="new-password"
                                            placeholder="At least 8 characters"
                                            value={values.password}
                                            onChange={handleChange}
                                            onBlur={handleBlur}
                                            aria-invalid={Boolean(touched.password && errors.password)}
                                            aria-describedby={errors.password ? 'password-error' : undefined}
                                            disabled={isLoading}
                                            required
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
                                    <p className={styles.hint}>Use letters and numbers, 8 characters or more.</p>
                                    {touched.password && errors.password && (
                                        <p className={styles.error} id="password-error" role="alert">{errors.password}</p>
                                    )}
                                </div>

                                <div className={styles.inputGroup}>
                                    <label className={styles.label} htmlFor="mobileNumber">
                                        Mobile number <span className={styles.optional}>(optional)</span>
                                    </label>
                                    <div className={fieldClass('mobileNumber')}>
                                        <span className={styles.countryCode}>
                                            <Phone size={16} strokeWidth={2.2} aria-hidden="true" /> +91
                                        </span>
                                        <input
                                            className={styles.phoneInput}
                                            id="mobileNumber"
                                            name="mobileNumber"
                                            type="tel"
                                            inputMode="numeric"
                                            autoComplete="tel-national"
                                            maxLength={10}
                                            placeholder="98765 43210"
                                            value={values.mobileNumber}
                                            onChange={handleChange}
                                            onBlur={handleBlur}
                                            aria-invalid={Boolean(touched.mobileNumber && errors.mobileNumber)}
                                            aria-describedby={errors.mobileNumber ? 'mobileNumber-error' : undefined}
                                            disabled={isLoading}
                                        />
                                    </div>
                                    <p className={styles.hint}>Helps our delivery partner reach you.</p>
                                    {touched.mobileNumber && errors.mobileNumber && (
                                        <p className={styles.error} id="mobileNumber-error" role="alert">{errors.mobileNumber}</p>
                                    )}
                                </div>

                                <div>
                                    <button
                                        className={`${styles.link} ${styles.linkWithIcon}`}
                                        type="button"
                                        onClick={toggleReferral}
                                        aria-expanded={showReferral}
                                        disabled={isLoading}
                                    >
                                        {showReferral ? (
                                            <>
                                                <Minus size={15} strokeWidth={2.6} aria-hidden="true" />
                                                Remove referral code
                                            </>
                                        ) : (
                                            <>
                                                <Plus size={15} strokeWidth={2.6} aria-hidden="true" />
                                                Have a referral code?
                                            </>
                                        )}
                                    </button>
                                    {showReferral && (
                                        <div className={`${styles.inputGroup} ${styles.referralField}`}>
                                            <label className={styles.label} htmlFor="referralCode">Referral code</label>
                                            <div className={fieldClass('referralCode')}>
                                                <Gift className={styles.fieldIcon} size={18} strokeWidth={2.2} aria-hidden="true" />
                                                <input
                                                    className={styles.phoneInput}
                                                    id="referralCode"
                                                    name="referralCode"
                                                    type="text"
                                                    autoComplete="off"
                                                    placeholder="Enter code"
                                                    value={values.referralCode}
                                                    onChange={handleChange}
                                                    onBlur={handleBlur}
                                                    aria-invalid={Boolean(touched.referralCode && errors.referralCode)}
                                                    aria-describedby={errors.referralCode ? 'referralCode-error' : undefined}
                                                    disabled={isLoading}
                                                />
                                            </div>
                                            {touched.referralCode && errors.referralCode && (
                                                <p className={styles.error} id="referralCode-error" role="alert">{errors.referralCode}</p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <label className={`${styles.checkboxLabel} ${styles.consent}`} htmlFor="whatsappConsent">
                                    <input
                                        className={styles.checkbox}
                                        id="whatsappConsent"
                                        name="whatsappConsent"
                                        type="checkbox"
                                        checked={whatsappConsent}
                                        onChange={(event) => setWhatsappConsent(event.target.checked)}
                                        disabled={isLoading}
                                    />
                                    Send me delivery updates and offers on WhatsApp (if I add a number).
                                </label>

                                <button className={styles.submitBtn} type="submit" disabled={isLoading}>
                                    {isLoading ? (
                                        <>
                                            <Loader2 className={styles.spin} size={18} strokeWidth={2.4} />
                                            Creating account...
                                        </>
                                    ) : (
                                        <>
                                            Create account
                                            <ArrowRight size={18} strokeWidth={2.4} />
                                        </>
                                    )}
                                </button>
                            </form>

                            <div className={styles.securityFooter}>
                                <span className={styles.securityNote}>
                                    <ShieldCheck size={15} strokeWidth={2.3} aria-hidden="true" />
                                    256-bit encrypted and privacy protected
                                </span>
                            </div>

                            <p className={styles.footer}>
                                Already have an account? <Link href="/auth/login">Log in</Link>
                            </p>
                        </div>
                    </section>
                </div>
            </main>
        </div>
    );
}