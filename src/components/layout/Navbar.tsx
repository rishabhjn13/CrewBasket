'use client';

import React, {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
    ArrowRight,
    Compass,
    Lightbulb,
    LogIn,
    MapPin,
    Menu,
    RefreshCw,
    Search,
    ShoppingBasket,
    ShoppingCart,
    Tag,
    X,
    type LucideIcon,
} from 'lucide-react';
import { cn } from '@/utils/helpers';
import { useAuthStore } from '@/store/useAuthStore';
import { useBasketStore } from '@/store/useBasketStore';
import styles from './Navbar.module.css';

import BasketsModal from '../basket/BasketsModal';
import { useBasketsStore } from '@/store/useBasketsStore';

const NAV_LINKS: { label: string; href: string; Icon: LucideIcon }[] = [
    { label: 'Explore', href: '/#categories', Icon: Compass },
    { label: 'Offers', href: '/#deals', Icon: Tag },
    { label: 'How it works', href: '/#how-it-works', Icon: Lightbulb },
];

const SCROLL_THRESHOLD = 20;

const GEO_ERRORS: Record<number, string> = {
    1: 'Location access denied',
    2: 'Location unavailable',
    3: 'Location timed out',
};

/* Scroll position as an external store: correct on first paint, no setState in an effect */
const subscribeToScroll = (onChange: () => void) => {
    window.addEventListener('scroll', onChange, { passive: true });
    return () => window.removeEventListener('scroll', onChange);
};
const getScrolled = () => window.scrollY > SCROLL_THRESHOLD;
const getServerScrolled = () => false;

const getInitials = (name?: string | null) =>
    name
        ?.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('') || 'U';

interface AvatarProps {
    name?: string | null;
    photoURL?: string | null;
    size: number;
}

const Avatar: React.FC<AvatarProps> = ({ name, photoURL, size }) =>
    photoURL ? (
        <Image
            src={photoURL}
            alt="Profile"
            width={size}
            height={size}
            className={styles.avatar}
        />
    ) : (
        <span
            className={styles.avatarFallback}
            style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
            aria-hidden="true"
        >
            {getInitials(name)}
        </span>
    );

const Navbar: React.FC = () => {
    const [menuOpen, setMenuOpen] = useState(false);
    const [addressLoading, setAddressLoading] = useState(true);
    const [currentAddress, setCurrentAddress] = useState('Detecting location...');

    const shellRef = useRef<HTMLDivElement>(null);
    const hamburgerRef = useRef<HTMLButtonElement>(null);
    const drawerId = useId();

    const user = useAuthStore((state) => state.user);
    const { items, isBasketOpen, openBasket, closeBasket } = useBasketStore();
    const scrolled = useSyncExternalStore(subscribeToScroll, getScrolled, getServerScrolled);

    /* ── Location ── */
    const updateAddress = useCallback(() => {
        if (!navigator.geolocation) {
            // Deferred so state isn't set synchronously when called from an effect
            Promise.resolve().then(() => {
                setCurrentAddress(GEO_ERRORS[2]);
                setAddressLoading(false);
            });
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                try {
                    const response = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&addressdetails=1&zoom=18`,
                    );
                    if (!response.ok) throw new Error('Failed to fetch address');
                    const data = await response.json();

                    if (data?.address) {
                        const addr = data.address;
                        const parts = [
                            addr.road || addr.neighbourhood || addr.suburb,
                            addr.city || addr.town || addr.village || addr.county,
                            addr.state,
                            addr.postcode,
                        ].filter(Boolean);
                        setCurrentAddress(parts.join(', ') || 'Address not found');
                    } else {
                        setCurrentAddress('Could not determine address');
                    }
                } catch {
                    setCurrentAddress('Failed to fetch address');
                } finally {
                    setAddressLoading(false);
                }
            },
            (error) => {
                setCurrentAddress(GEO_ERRORS[error.code] || 'Unable to retrieve location');
                setAddressLoading(false);
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        );
    }, []);

    useEffect(() => {
        updateAddress();
    }, [updateAddress]);

    const handleRefreshAddress = () => {
        if (addressLoading) return;
        setAddressLoading(true);
        updateAddress();
    };

    /* ── Mobile menu: outside click, Escape, scroll lock (only while open) ── */
    useEffect(() => {
        if (!menuOpen) return;

        const onMouseDown = (e: MouseEvent) => {
            if (shellRef.current && !shellRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setMenuOpen(false);
                hamburgerRef.current?.focus();
            }
        };

        document.addEventListener('mousedown', onMouseDown);
        document.addEventListener('keydown', onKeyDown);
        document.body.style.overflow = 'hidden';

        return () => {
            document.removeEventListener('mousedown', onMouseDown);
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = '';
        };
    }, [menuOpen]);

    const closeMenu = () => setMenuOpen(false);

    const baskets = useBasketsStore((state) => state.baskets);
    const totalItems = baskets.reduce(
        (sum, b) => sum + b.items.reduce((s, i) => s + i.quantity, 0),
        0,
    );
    const basketLabel = `Basket, ${totalItems} ${totalItems === 1 ? 'item' : 'items'}`;
    const fullName = user?.displayName || 'Profile';
    const firstName = fullName.split(' ')[0];

    return (
        <>
            {/* Mobile menu backdrop */}
            <div
                className={cn(styles.backdrop, menuOpen && styles.backdropVisible)}
                onClick={closeMenu}
                aria-hidden="true"
            />

            <header className={styles.header}>
                <div className={styles.shell} ref={shellRef}>
                    <nav className={styles.bar} data-scrolled={scrolled} aria-label="Main">
                        {/* ── Logo ── */}
                        <Link href="/" className={styles.logo} aria-label="CrewBasket home" onClick={closeMenu}>
                            <span className={styles.logoMark}>
                                <ShoppingBasket size={19} strokeWidth={2.4} />
                            </span>
                            <span className={styles.logoText}>
                                CrewBasket<span className={styles.logoDot}>.</span>
                            </span>
                        </Link>

                        {/* ── Desktop links ── */}
                        <ul className={styles.links} role="list">
                            {NAV_LINKS.map((link) => (
                                <li key={link.href}>
                                    <Link href={link.href} className={styles.link}>
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>

                        <div className={styles.spacer} />

                        {/* ── Address pill (desktop) ── */}
                        <div className={styles.addressPill}>
                            <span className={styles.pinChip}>
                                <MapPin size={15} strokeWidth={2.4} />
                            </span>
                            <span className={styles.addressCopy}>
                                <span className={styles.addressLabel}>Deliver to</span>
                                <span className={styles.addressText} title={currentAddress} aria-live="polite">
                                    {currentAddress}
                                </span>
                            </span>
                            <button
                                type="button"
                                className={cn(styles.updateBtn, addressLoading && styles.updateBtnSpinning)}
                                onClick={handleRefreshAddress}
                                disabled={addressLoading}
                                aria-label="Update location"
                                title="Update location"
                            >
                                <RefreshCw size={14} strokeWidth={2.4} />
                            </button>
                        </div>

                        {/* ── Actions ── */}
                        <div className={styles.actions}>
                            <Link href="/search" className={styles.iconBtn} aria-label="Search products">
                                <Search size={19} strokeWidth={2.2} />
                            </Link>

                            {user ? (
                                <>
                                    <button
                                        type="button"
                                        className={styles.cartBtn}
                                        onClick={openBasket}
                                        aria-label={basketLabel}
                                    >
                                        <ShoppingCart size={19} strokeWidth={2.2} />
                                        <span className={styles.cartLabel}>Baskets</span>
                                        {totalItems > 0 && (
                                            <span key={totalItems} className={styles.cartBadge}>
                                                {totalItems}
                                            </span>
                                        )}
                                    </button>

                                    <Link
                                        href="/dashboard"
                                        className={styles.profileBtn}
                                        aria-label={`Account, ${fullName}`}
                                    >
                                        <Avatar name={user?.displayName} photoURL={user?.photoURL} size={32} />
                                        <span className={styles.profileName}>{firstName}</span>
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link href="/auth/login" className={styles.signInBtn}>
                                        Sign In
                                    </Link>
                                    <Link href="/search" className={styles.ctaBtn}>
                                        Order Now
                                        <ArrowRight size={16} strokeWidth={2.4} />
                                    </Link>
                                </>
                            )}

                            {/* ── Hamburger ── */}
                            <button
                                type="button"
                                ref={hamburgerRef}
                                className={styles.hamburger}
                                onClick={() => setMenuOpen((v) => !v)}
                                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                                aria-expanded={menuOpen}
                                aria-controls={drawerId}
                            >
                                {menuOpen ? (
                                    <X key="close" className={styles.hIcon} size={20} strokeWidth={2.4} />
                                ) : (
                                    <Menu key="open" className={styles.hIcon} size={20} strokeWidth={2.4} />
                                )}
                            </button>
                        </div>
                    </nav>

                    {/* ── Mobile drawer ── */}
                    <div
                        id={drawerId}
                        className={cn(styles.drawer, menuOpen && styles.drawerOpen)}
                        aria-hidden={!menuOpen}
                    >
                        <div className={styles.drawerInner}>
                            <Link href="/search" className={styles.drawerSearch} onClick={closeMenu}>
                                <Search size={18} strokeWidth={2.2} />
                                Search for groceries…
                            </Link>

                            <div className={styles.drawerAddress}>
                                <span className={styles.pinChip}>
                                    <MapPin size={15} strokeWidth={2.4} />
                                </span>
                                <span className={styles.drawerAddressCopy}>
                                    <span className={styles.addressLabel}>Deliver to</span>
                                    <span className={styles.drawerAddressText}>{currentAddress}</span>
                                </span>
                                <button
                                    type="button"
                                    className={cn(styles.updateBtn, addressLoading && styles.updateBtnSpinning)}
                                    onClick={handleRefreshAddress}
                                    disabled={addressLoading}
                                    aria-label="Update location"
                                >
                                    <RefreshCw size={14} strokeWidth={2.4} />
                                </button>
                            </div>

                            <ul className={styles.drawerLinks} role="list">
                                {NAV_LINKS.map(({ label, href, Icon }, i) => (
                                    <li key={href} style={{ '--delay': `${i * 0.06}s` } as React.CSSProperties}>
                                        <Link href={href} className={styles.drawerLink} onClick={closeMenu}>
                                            <span className={styles.drawerLinkIcon}>
                                                <Icon size={18} strokeWidth={2.2} />
                                            </span>
                                            <span className={styles.drawerLinkLabel}>{label}</span>
                                            <ArrowRight className={styles.drawerLinkArrow} size={16} strokeWidth={2.2} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>

                            <div className={styles.drawerActions}>
                                {user ? (
                                    <>
                                        <button
                                            type="button"
                                            className={styles.drawerCartBtn}
                                            onClick={() => {
                                                openBasket();
                                                closeMenu();
                                            }}
                                        >
                                            <ShoppingCart size={18} strokeWidth={2.2} />
                                            View Basket
                                            {totalItems > 0 && (
                                                <span className={styles.drawerCartBadge}>{totalItems}</span>
                                            )}
                                        </button>
                                        <Link href="/dashboard" className={styles.drawerProfileBtn} onClick={closeMenu}>
                                            <Avatar name={user?.displayName} photoURL={user?.photoURL} size={28} />
                                            {user?.displayName || 'My Profile'}
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        <Link href="/auth/login" className={styles.drawerSignIn} onClick={closeMenu}>
                                            <LogIn size={18} strokeWidth={2.2} />
                                            Sign In
                                        </Link>
                                        <Link href="/search" className={styles.drawerCta} onClick={closeMenu}>
                                            Order Now
                                            <ArrowRight size={16} strokeWidth={2.4} />
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            {/* Outside the blurred bar: backdrop-filter would otherwise trap a fixed sidebar */}
            <BasketsModal
                isOpen={isBasketOpen}
                onClose={closeBasket}
                currentUser={
                    user
                        ? { uid: user.uid, displayName: user.displayName ?? 'You', photoURL: user.photoURL }
                        : null
                }
            />
        </>
    );
};

export default Navbar;