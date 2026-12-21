'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
    ArrowRight,
    CreditCard,
    Loader2,
    LogOut,
    MapPin,
    MessageSquareText,
    Moon,
    PackageCheck,
    PackageSearch,
    PiggyBank,
    ShieldCheck,
    Sparkles,
    Sun,
    Sunset,
    Timer,
    User,
    type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { logout } from '@/services/aws/auth';
import styles from './Dashboard.module.css';
import Navbar from '@/components/layout/Navbar';

type Tone = 'green' | 'blue' | 'orange' | 'purple' | 'pink' | 'teal';

interface QuickAction {
    title: string;
    desc: string;
    href: string;
    Icon: LucideIcon;
    tone: Tone;
}

interface Stat {
    value: string;
    label: string;
    Icon: LucideIcon;
    tone: Tone;
}

const TONES: Record<Tone, string> = {
    green: '#00a877',
    blue: '#3b82f6',
    orange: '#f97316',
    purple: '#8b5cf6',
    pink: '#ec4899',
    teal: '#14b8a6',
};

const toneStyle = (tone: Tone) => ({ ['--tone' as string]: TONES[tone] });

const quickActions: QuickAction[] = [
    {
        title: 'Edit Profile',
        desc: 'Update your personal information',
        href: '/dashboard/edit-profile',
        Icon: User,
        tone: 'green',
    },
    {
        title: 'Security & 2FA',
        desc: 'Manage password and two-factor authentication',
        href: '/dashboard/security',
        Icon: ShieldCheck,
        tone: 'purple',
    },
    {
        title: 'Track Orders',
        desc: 'View and track your recent deliveries',
        href: '/dashboard/orders',
        Icon: PackageSearch,
        tone: 'orange',
    },
    {
        title: 'Write to Us',
        desc: 'Send feedback or report an issue',
        href: '/dashboard/support',
        Icon: MessageSquareText,
        tone: 'blue',
    },
    {
        title: 'Payment Methods',
        desc: 'Add or remove your saved cards',
        href: '/dashboard/payments',
        Icon: CreditCard,
        tone: 'pink',
    },
    {
        title: 'Address Book',
        desc: 'Manage your delivery addresses',
        href: '/dashboard/address-book',
        Icon: MapPin,
        tone: 'teal',
    },
];

const stats: Stat[] = [
    { value: '0', label: 'Orders Delivered', Icon: PackageCheck, tone: 'green' },
    { value: '0%', label: 'On-time Rate', Icon: Timer, tone: 'blue' },
    { value: '₹0', label: 'Saved this month', Icon: PiggyBank, tone: 'orange' },
];

const getGreeting = (hour: number): { label: string; Icon: LucideIcon } => {
    if (hour < 12) return { label: 'Good Morning', Icon: Sun };
    if (hour < 18) return { label: 'Good Afternoon', Icon: Sunset };
    return { label: 'Good Evening', Icon: Moon };
};

const getInitials = (name: string) =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('') || 'U';

// The hour never needs to notify React, so the subscription is a no-op.
// The server snapshot is null, so server and first client render match.
const subscribeToHour = () => () => { };
const getClientHour = (): number | null => new Date().getHours();
const getServerHour = (): number | null => null;

const DashboardContent = () => {
    const router = useRouter();
    const { user } = useAuthStore();
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const hour = useSyncExternalStore(subscribeToHour, getClientHour, getServerHour);

    useEffect(() => {
        if (!user) {
            router.push('/auth/login');
        }
    }, [user, router]);

    const handleLogout = async () => {
        if (isLoggingOut) return;

        setIsLoggingOut(true);

        try {
            await fetch('/api/logout', {
                method: 'POST',
                credentials: 'include',
            });
            await logout();

            window.location.href = '/';
        } catch (err) {
            console.error('Logout failed', err);
            setIsLoggingOut(false);
        }
    };

    const displayName = user?.displayName || 'User';
    const { label: greetingLabel, Icon: GreetingIcon } =
        hour === null ? { label: 'Welcome', Icon: Sparkles } : getGreeting(hour);

    return (
        <>
            <Navbar />
            <div className={styles.dashboard}>
                <div className={styles.container}>
                    {/* Hero header */}
                    <header className={styles.hero}>
                        <div className={styles.heroMain}>
                            <div className={styles.avatar} aria-hidden="true">
                                {getInitials(displayName)}
                            </div>

                            <div className={styles.heroText}>
                                <span className={styles.greetingPill}>
                                    <GreetingIcon size={14} strokeWidth={2.4} />
                                    {greetingLabel}
                                </span>
                                <h1 className={styles.greeting}>{displayName}</h1>
                                <p className={styles.subgreeting}>Welcome to your CrewBasket account</p>
                            </div>
                        </div>

                        <button
                            onClick={handleLogout}
                            disabled={isLoggingOut}
                            className={styles.logoutBtn}
                        >
                            {isLoggingOut ? (
                                <Loader2 size={18} strokeWidth={2.4} className={styles.spin} />
                            ) : (
                                <LogOut size={18} strokeWidth={2.4} />
                            )}
                            {isLoggingOut ? 'Logging out...' : 'Logout'}
                        </button>
                    </header>

                    {/* Stats */}
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <h2 className={styles.sectionTitle}>Your Activity</h2>
                            <p className={styles.sectionDesc}>A quick look at how things are going</p>
                        </div>

                        <div className={styles.statsGrid}>
                            {stats.map(({ value, label, Icon, tone }, index) => (
                                <div
                                    key={label}
                                    className={styles.statCard}
                                    style={{ ...toneStyle(tone), animationDelay: `${index * 70}ms` }}
                                >
                                    <div className={styles.iconChip}>
                                        <Icon size={22} strokeWidth={2.2} />
                                    </div>
                                    <div>
                                        <div className={styles.statNumber}>{value}</div>
                                        <div className={styles.statLabel}>{label}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Quick actions */}
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <h2 className={styles.sectionTitle}>Quick Actions</h2>
                            <p className={styles.sectionDesc}>Manage your account in a couple of taps</p>
                        </div>

                        <div className={styles.grid}>
                            {quickActions.map(({ title, desc, href, Icon, tone }, index) => (
                                <Link
                                    href={href}
                                    key={href}
                                    className={styles.card}
                                    style={{ ...toneStyle(tone), animationDelay: `${180 + index * 60}ms` }}
                                >
                                    <div className={`${styles.iconChip} ${styles.iconChipLg}`}>
                                        <Icon size={26} strokeWidth={2} />
                                    </div>

                                    <div className={styles.cardContent}>
                                        <h3 className={styles.cardTitle}>{title}</h3>
                                        <p className={styles.cardDesc}>{desc}</p>
                                    </div>

                                    <span className={styles.cardArrow} aria-hidden="true">
                                        <ArrowRight size={18} strokeWidth={2.4} />
                                    </span>
                                </Link>
                            ))}
                        </div>
                    </section>
                </div>
            </div>
        </>
    );
};

export default DashboardContent;