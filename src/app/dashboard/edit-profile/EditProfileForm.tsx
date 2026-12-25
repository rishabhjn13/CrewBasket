'use client';

import React, { useState } from 'react';
import styles from './EditProfile.module.css';
import Navbar from '@/components/layout/Navbar';
import Toggle from '@/components/ui/Toggle';
import FormField from './FormField';
import { useAuthStore } from '@/store/useAuthStore';
import { updateProfile, type ProfileUpdate } from '@/services/aws/profile';
import { BIO_LIMIT, DEFAULT_AVATAR_URL, GENDER_OPTIONS } from '@/lib/configs/profile';
import toast, { Toaster } from 'react-hot-toast';
import Image from 'next/image';
import PhotoUrlModal from './PhotoUrlModal';
import PhoneField from './PhoneField';
import { validatePhone } from '@/lib/configs/profile';

type EditableProfileUpdate = Omit<
    ProfileUpdate,
    "createdAt" | "provider" | "referralCode"
>;

type ProfileFormValues = Required<EditableProfileUpdate>;
type TextFieldName = 'fullName' | 'displayName' | 'email' | 'dateOfBirth' | 'city';

/* ---------- Read-only account helpers ---------- */

const PROVIDER_LABELS: Record<string, string> = {
    'google.com': 'Google',
    google: 'Google',
    password: 'Email & password',
    email: 'Email & password',
    phone: 'Phone number',
    'facebook.com': 'Facebook',
    'apple.com': 'Apple',
};

const providerLabel = (provider?: string) => {
    if (!provider) return '—';
    return PROVIDER_LABELS[provider.toLowerCase()] ?? provider.charAt(0).toUpperCase() + provider.slice(1);
};

/** createdAt may arrive as a Date, ISO string, epoch number, or a Firestore Timestamp. */
const toDate = (value: unknown): Date | null => {
    if (!value) return null;
    if (value instanceof Date) return value;
    if (typeof value === 'string' || typeof value === 'number') {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }
    if (typeof value === 'object') {
        const stamp = value as { toDate?: () => Date; seconds?: number };
        if (typeof stamp.toDate === 'function') return stamp.toDate();
        if (typeof stamp.seconds === 'number') return new Date(stamp.seconds * 1000);
    }
    return null;
};

const formatMemberSince = (value: unknown) => {
    const date = toDate(value);
    return date
        ? date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
        : '—';
};

/** A read-only value with a copy button (used for the user ID and referral code). */
const CopyField: React.FC<{ label: string; value: string; copiedMessage: string }> = ({
    label,
    value,
    copiedMessage,
}) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            toast.success(copiedMessage);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error(`Could not copy ${label.toLowerCase()}`);
        }
    };

    return (
        <div className={styles.formGroup}>
            <span className={styles.fieldLabel}>{label}</span>
            <div className={styles.uidRow}>
                <span className={styles.uidValue} title={value}>
                    {value || '—'}
                </span>
                <button
                    type="button"
                    className={`${styles.copyBtn} ${copied ? styles.copyBtnDone : ''}`}
                    onClick={handleCopy}
                    disabled={!value}
                    aria-label={`Copy ${label}`}
                >
                    {copied ? '✓ Copied' : 'Copy'}
                </button>
            </div>
        </div>
    );
};

const EditProfileForm = () => {
    const user = useAuthStore((state) => state.user);
    const [formData, setFormData] = useState<ProfileFormValues>({
        fullName: user?.fullName ?? '',
        displayName: user?.displayName ?? '',
        email: user?.email ?? '',
        phoneNumber: user?.phoneNumber ?? '',
        dateOfBirth: user?.dateOfBirth ?? '',
        gender: user?.gender ?? '',
        city: user?.city ?? '',
        bio: user?.bio ?? '',
        whatsappNotifications: user?.whatsappNotifications ?? false,
        photoURL: user?.photoURL ?? '',
    });

    const [isSaving, setIsSaving] = useState(false);
    const [showPhotoModal, setShowPhotoModal] = useState(false);
    // The phone is only validated once the user has changed it, so an older saved number
    // never blocks saving other fields.
    const [phoneEdited, setPhoneEdited] = useState(false);
    const [phoneTouched, setPhoneTouched] = useState(false);

    const phoneError = phoneEdited ? validatePhone(formData.phoneNumber) : '';

    // Read-only account details: set by the system, never part of the update payload.
    const uid = user?.uid ?? '';
    const referralCode = user?.referralCode ?? '';
    const provider = user?.provider;
    const memberSince = formatMemberSince(user?.createdAt);

    const avatarSrc = formData.photoURL || DEFAULT_AVATAR_URL; // display only, never saved
    const headline = formData.fullName || formData.displayName || 'Your profile';

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
    ) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    /** Shared props for the plain text inputs. */
    const field = (name: TextFieldName) => ({
        name,
        value: formData[name],
        onChange: handleChange,
    });

    /** PhoneField always passes the full number with country code, e.g. "+919876543210". */
    const handlePhoneChange = (phoneNumber: string) => {
        setPhoneEdited(true);
        setFormData((prev) => ({ ...prev, phoneNumber }));
    };

    const toggleWhatsapp = () =>
        setFormData((prev) => ({ ...prev, whatsappNotifications: !prev.whatsappNotifications }));

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        if (phoneError) {
            setPhoneTouched(true);
            toast.error(phoneError);
            document.getElementById('phoneNumber')?.focus();
            return;
        }

        setIsSaving(true);

        const result = await updateProfile(formData);

        if (result.success) {
            toast.success('Profile updated successfully!');
        } else {
            toast.error(`Failed to update profile: ${result.error}`);
        }

        setIsSaving(false);
    };

    const handlePhotoSave = async (url: string) => {
        const result = await updateProfile({ photoURL: url });
        if (result.success) {
            setFormData((prev) => ({ ...prev, photoURL: url }));
            toast.success(url ? 'Profile photo updated!' : 'Profile photo removed.');
        }
        return result;
    };

    return (
        <>
            <Navbar />
            {showPhotoModal && (
                <PhotoUrlModal
                    currentUrl={formData.photoURL}
                    onSave={handlePhotoSave}
                    onClose={() => setShowPhotoModal(false)}
                />
            )}
            <Toaster position="top-right" />
            <div className={styles.page}>
                <div className={styles.container}>
                    <div className={styles.header}>
                        <h1>Edit Profile</h1>
                        <p>Manage your personal information and preferences</p>
                    </div>

                    {/* Identity card */}
                    <section className={styles.identity} aria-label="Profile summary">
                        <div className={styles.avatar}>
                            <Image src={avatarSrc} alt="Avatar" width={100} height={100} unoptimized />
                        </div>

                        <div className={styles.identityInfo}>
                            <h2 className={styles.identityName}>{headline}</h2>
                            {formData.email && <p className={styles.identityEmail}>{formData.email}</p>}
                            <div className={styles.badges}>
                                <span className={styles.badge}>{providerLabel(provider)}</span>
                                <span className={styles.badgeMuted}>Member since {memberSince}</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            className={styles.changePhotoBtn}
                            onClick={() => setShowPhotoModal(true)}
                        >
                            Change Photo
                        </button>
                    </section>

                    <form onSubmit={handleSave} className={styles.form}>
                        {/* Account (read-only) */}
                        <section className={styles.card} aria-labelledby="account-title">
                            <div className={styles.cardHead}>
                                <h2 id="account-title" className={styles.cardTitle}>Account</h2>
                                <p className={styles.cardHint}>
                                    These details are set by CrewBasket and can&apos;t be edited.
                                </p>
                            </div>

                            <CopyField label="User ID" value={uid} copiedMessage="UID copied to clipboard" />
                            <CopyField
                                label="Referral Code"
                                value={referralCode}
                                copiedMessage="Referral code copied to clipboard"
                            />

                            <div className={styles.grid}>
                                <div className={styles.formGroup}>
                                    <span className={styles.fieldLabel}>Sign-in Method</span>
                                    <div className={styles.readonlyBox}>{providerLabel(provider)}</div>
                                </div>
                                <div className={styles.formGroup}>
                                    <span className={styles.fieldLabel}>Member Since</span>
                                    <div className={styles.readonlyBox}>{memberSince}</div>
                                </div>
                            </div>
                        </section>

                        {/* Personal details */}
                        <section className={styles.card} aria-labelledby="personal-title">
                            <div className={styles.cardHead}>
                                <h2 id="personal-title" className={styles.cardTitle}>Personal details</h2>
                                <p className={styles.cardHint}>
                                    Your display name is what others see on shared baskets.
                                </p>
                            </div>

                            <div className={styles.grid}>
                                <FormField label="Full Name" type="text" required placeholder="Enter your full name" {...field('fullName')} />
                                <FormField label="Display Name" type="text" required placeholder="How should we call you?" {...field('displayName')} />
                            </div>

                            <div className={styles.grid}>
                                <FormField label="Date of Birth" type="date" {...field('dateOfBirth')} />

                                <div className={styles.formGroup}>
                                    <label htmlFor="gender">Gender</label>
                                    <select id="gender" name="gender" value={formData.gender} onChange={handleChange}>
                                        {GENDER_OPTIONS.map(({ value, label }) => (
                                            <option key={value} value={value}>{label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <FormField label="City" type="text" placeholder="e.g. New Delhi" {...field('city')} />

                            <div className={styles.formGroup}>
                                <div className={styles.labelRow}>
                                    <label htmlFor="bio">Bio</label>
                                    <span className={styles.charCount}>
                                        {BIO_LIMIT - formData.bio.length} left
                                    </span>
                                </div>
                                <textarea
                                    id="bio"
                                    name="bio"
                                    rows={3}
                                    maxLength={BIO_LIMIT}
                                    value={formData.bio}
                                    onChange={handleChange}
                                    placeholder="Tell us a little about yourself"
                                />
                            </div>
                        </section>

                        {/* Contact */}
                        <section className={styles.card} aria-labelledby="contact-title">
                            <div className={styles.cardHead}>
                                <h2 id="contact-title" className={styles.cardTitle}>Contact</h2>
                                <p className={styles.cardHint}>Where we send receipts and delivery updates.</p>
                            </div>

                            <FormField label="Email Address" type="email" required placeholder="your@email.com" {...field('email')} />
                            <PhoneField
                                label="Phone Number"
                                value={formData.phoneNumber}
                                onChange={handlePhoneChange}
                                onBlur={() => phoneEdited && setPhoneTouched(true)}
                                error={phoneTouched ? phoneError : ''}
                            />
                        </section>

                        {/* Notifications */}
                        <section className={styles.card} aria-labelledby="notifications-title">
                            <div className={styles.cardHead}>
                                <h2 id="notifications-title" className={styles.cardTitle}>Notifications</h2>
                            </div>

                            <div className={styles.toggleRow}>
                                <div className={styles.toggleInfo}>
                                    <span className={styles.toggleLabel}>WhatsApp notifications</span>
                                    <span className={styles.toggleSub}>
                                        Get order updates and offers on your phone number
                                    </span>
                                </div>
                                <Toggle
                                    on={formData.whatsappNotifications}
                                    onChange={toggleWhatsapp}
                                    label="Subscribe to WhatsApp notifications"
                                />
                            </div>
                        </section>

                        <button type="submit" className={styles.saveBtn} disabled={isSaving}>
                            {isSaving ? 'Updating Profile...' : 'Save Changes'}
                        </button>
                    </form>
                </div>
            </div>
        </>
    );
};

export default EditProfileForm;