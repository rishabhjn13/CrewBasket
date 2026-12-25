"use client";

import { useBasketStore } from "@/store/useBasketStore";
import { summarizeBasket, useBasketsStore } from "@/store/useBasketsStore";
import type { Basket, BasketKind, BasketsModalProps } from "@/types/basket";
import {
    ArrowRight,
    Check,
    Copy,
    Menu,
    Plus,
    ShoppingBasket,
    Trash2,
    User,
    Users,
    X,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import styles from "./BasketsModal.module.css";

type Filter = "all" | BasketKind;

const FILTERS: { value: Filter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "solo", label: "Solo" },
    { value: "shared", label: "Shared" },
];

const MAX_AVATARS = 3;

const initials = (name: string) =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");

const emptySubscribe = () => () => { };

const MemberAvatar: React.FC<{
    displayName: string;
    photoURL?: string | null;
}> = ({ displayName, photoURL }) => {
    const [imgFailed, setImgFailed] = useState(false);

    if (photoURL && !imgFailed) {
        return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
                src={photoURL}
                alt={displayName}
                title={displayName}
                className={styles.avatarImg}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
            />
        );
    }

    return (
        <span className={styles.avatar} title={displayName}>
            {initials(displayName)}
        </span>
    );
};

interface BasketCardProps {
    basket: Basket;
    isActive: boolean;
    menuOpen: boolean;
    onToggleMenu: () => void;
    onCloseMenu: () => void;
    onSetActive: (basketId: string) => void;
    onDelete: (basket: Basket) => void;
    onNavigate: () => void;
}

const BasketCard: React.FC<BasketCardProps> = ({
    basket,
    isActive,
    menuOpen,
    onToggleMenu,
    onCloseMenu,
    onSetActive,
    onDelete,
    onNavigate,
}) => {
    const { itemCount, subtotal, deliveryFee, total, amountToFreeDelivery } =
        summarizeBasket(basket);
    const extra = basket.members.length - MAX_AVATARS;
    const host = basket.members.find((m) => m.uid === basket.ownerUid);
    const [copiedCode, setCopiedCode] = useState(false);

    const handleCopyInvite = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!basket.inviteCode) return;
        try {
            await navigator.clipboard.writeText(basket.inviteCode);
            setCopiedCode(true);
            window.setTimeout(() => setCopiedCode(false), 1800);
        } catch {
            // Clipboard unavailable
        }
        onCloseMenu();
    };

    return (
        <li className={styles.cardWrapper}>
            <div className={styles.cardTop}>
                <div className={styles.badgesRow}>
                    <span
                        className={`${styles.kindBadge} ${basket.kind === "shared" ? styles.kindShared : ""}`}
                    >
                        {basket.kind === "shared" ? (
                            <Users size={13} strokeWidth={2.4} />
                        ) : (
                            <User size={13} strokeWidth={2.4} />
                        )}
                        {basket.kind === "shared" ? "Shared" : "Solo"}
                    </span>

                    <span className={`${styles.statusTag} ${styles[`status_${basket.status}`]}`}>
                        {basket.status === "open"
                            ? "Open"
                            : basket.status === "locked"
                                ? "Locked"
                                : "Ordered"}
                    </span>

                    {isActive && <span className={styles.activeTag}>Active</span>}
                </div>

                <div className={styles.menuContainer}>
                    <button
                        type="button"
                        className={styles.menuBtn}
                        aria-label={`Options for ${basket.name}`}
                        aria-expanded={menuOpen}
                        aria-haspopup="menu"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onToggleMenu();
                        }}
                    >
                        <Menu size={17} strokeWidth={2.2} />
                    </button>

                    {menuOpen && (
                        <div
                            className={styles.dropdownMenu}
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <button
                                type="button"
                                role="menuitem"
                                className={styles.menuItem}
                                onClick={() => {
                                    onSetActive(basket.id);
                                    onCloseMenu();
                                }}
                            >
                                Set as active basket
                            </button>

                            {basket.kind === "shared" && basket.inviteCode && (
                                <button
                                    type="button"
                                    role="menuitem"
                                    className={styles.menuItem}
                                    onClick={handleCopyInvite}
                                >
                                    {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                                    {copiedCode ? "Copied code" : `Copy invite (${basket.inviteCode})`}
                                </button>
                            )}

                            <button
                                type="button"
                                role="menuitem"
                                className={`${styles.menuItem} ${styles.menuItemDanger}`}
                                onClick={() => {
                                    onCloseMenu();
                                    onDelete(basket);
                                }}
                            >
                                <Trash2 size={14} />
                                Delete basket
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <Link
                href={`/baskets/${basket.id}`}
                className={styles.cardLink}
                onClick={() => {
                    onSetActive(basket.id);
                    onNavigate();
                }}
                aria-label={`Open ${basket.name}`}
            >
                <h3 className={styles.cardName}>{basket.name}</h3>

                <p className={styles.cardHost}>
                    Host: <strong>{host?.displayName ?? basket.ownerUid}</strong>
                </p>

                {basket.kind === "shared" && basket.inviteCode && (
                    <p className={styles.inviteChip}>Invite: {basket.inviteCode}</p>
                )}

                <div className={styles.breakdownBox}>
                    <div className={styles.breakdownRow}>
                        <span>Items</span>
                        <span>{itemCount}</span>
                    </div>
                    <div className={styles.breakdownRow}>
                        <span>Subtotal</span>
                        <span>₹{subtotal.toFixed(0)}</span>
                    </div>
                    <div className={styles.breakdownRow}>
                        <span>Delivery</span>
                        <span>{deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}</span>
                    </div>
                </div>

                {itemCount > 0 && amountToFreeDelivery > 0 && (
                    <p className={styles.freeHint}>
                        Add ₹{amountToFreeDelivery.toFixed(0)} more for free delivery
                    </p>
                )}

                <div className={styles.cardBottom}>
                    <div
                        className={styles.avatars}
                        aria-label={`${basket.members.length} members`}
                    >
                        {basket.members.slice(0, MAX_AVATARS).map((member) => (
                            <MemberAvatar
                                key={member.uid}
                                displayName={member.displayName}
                                photoURL={member.photoURL}
                            />
                        ))}
                        {extra > 0 && <span className={styles.avatar}>+{extra}</span>}
                    </div>

                    <div className={styles.cardTotalWrap}>
                        <span className={styles.cardTotal}>
                            ₹{total.toLocaleString("en-IN")}
                        </span>
                        <ArrowRight
                            className={styles.cardArrow}
                            size={18}
                            strokeWidth={2.3}
                            aria-hidden="true"
                        />
                    </div>
                </div>
            </Link>
        </li>
    );
};

const BasketsModal: React.FC<BasketsModalProps> = ({
    isOpen,
    onClose,
    currentUser,
}) => {
    const baskets = useBasketsStore((state) => state.baskets);
    const isLoading = useBasketsStore((state) => state.isLoading);
    const error = useBasketsStore((state) => state.error);
    const fetchBaskets = useBasketsStore((state) => state.fetchBaskets);
    const createBasket = useBasketsStore((state) => state.createBasket);
    const joinBasketByCode = useBasketsStore((state) => state.joinBasketByCode);
    const deleteBasket = useBasketsStore((state) => state.deleteBasket);

    const activeBasketId = useBasketStore((state) => state.activeBasketId);
    const setActiveBasket = useBasketStore((state) => state.setActiveBasket);

    const [filter, setFilter] = useState<Filter>("all");
    const [mode, setMode] = useState<"none" | "create" | "join">("none");
    const [name, setName] = useState("");
    const [kind, setKind] = useState<BasketKind>("solo");
    const [inviteCode, setInviteCode] = useState("");
    const [joinError, setJoinError] = useState<string | null>(null);
    const [isJoining, setIsJoining] = useState(false);
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
    if (prevIsOpen !== isOpen) {
        setPrevIsOpen(isOpen);
        if (!isOpen) {
            setOpenMenuId(null);
            setMode("none");
            setJoinError(null);
        }
    }

    const modalRef = useRef<HTMLDivElement | null>(null);

    const mounted = useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false,
    );

    useEffect(() => {
        if (isOpen && currentUser?.uid) {
            void fetchBaskets(currentUser.uid);
        }
    }, [isOpen, currentUser?.uid, fetchBaskets]);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                if (openMenuId) setOpenMenuId(null);
                else onClose();
            }
        };
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", onKey);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", onKey);
        };
    }, [isOpen, onClose, openMenuId]);

    const visible = useMemo(
        () =>
            filter === "all" ? baskets : baskets.filter((b) => b.kind === filter),
        [baskets, filter],
    );

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentUser || !name.trim()) return;
        await createBasket({ name, kind }, currentUser);
        setName("");
        setKind("solo");
        setMode("none");
        setFilter("all");
    };

    const handleJoin = async (e: React.FormEvent) => {
        e.preventDefault();
        const normalized = inviteCode.trim().toUpperCase();
        if (!currentUser) {
            setJoinError("Sign in to join a basket.");
            return;
        }
        if (!normalized) {
            setJoinError("Enter an invite code.");
            return;
        }

        setIsJoining(true);
        setJoinError(null);
        try {
            const joined = await joinBasketByCode?.(normalized, currentUser);
            setInviteCode("");
            setMode("none");
            setFilter("all");
            if (joined?.id) {
                setActiveBasket(joined.id, currentUser.uid);
            }
        } catch (err) {
            setJoinError(
                err instanceof Error ? err.message : "Could not join basket.",
            );
        } finally {
            setIsJoining(false);
        }
    };

    const handleDeleteBasket = async (basket: Basket) => {
        await deleteBasket(basket.id, currentUser?.uid);
    };

    if (!mounted || !isOpen) return null;

    return createPortal(
        <div
            className={styles.backdrop}
            onClick={() => {
                setOpenMenuId(null);
                onClose();
            }}
        >
            <div
                ref={modalRef}
                className={styles.modal}
                role="dialog"
                aria-modal="true"
                aria-label="Your baskets"
                onClick={(e) => {
                    setOpenMenuId(null);
                    e.stopPropagation();
                }}
            >
                {/* Header */}
                <div className={styles.header}>
                    <div className={styles.headerLeft}>
                        <h2>Your Baskets</h2>
                        <span className={styles.count}>({baskets.length})</span>
                    </div>
                    <button
                        type="button"
                        className={styles.closeBtn}
                        onClick={onClose}
                        aria-label="Close baskets"
                    >
                        <X size={20} strokeWidth={2.4} />
                    </button>
                </div>

                {/* Toolbar */}
                <div className={styles.toolbar}>
                    <div
                        className={styles.filters}
                        role="group"
                        aria-label="Filter baskets"
                    >
                        {FILTERS.map(({ value, label }) => (
                            <button
                                key={value}
                                type="button"
                                className={`${styles.filter} ${filter === value ? styles.filterActive : ""}`}
                                aria-pressed={filter === value}
                                onClick={() => setFilter(value)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <div className={styles.actionsRow}>
                        <button
                            type="button"
                            className={styles.joinBtn}
                            onClick={() => {
                                setJoinError(null);
                                setMode((prev) => (prev === "join" ? "none" : "join"));
                            }}
                            aria-expanded={mode === "join"}
                        >
                            <Users size={15} strokeWidth={2.3} />
                            Confirm join
                        </button>

                        <button
                            type="button"
                            className={styles.newBtn}
                            onClick={() =>
                                setMode((prev) => (prev === "create" ? "none" : "create"))
                            }
                            aria-expanded={mode === "create"}
                        >
                            <Plus size={16} strokeWidth={2.6} />
                            New basket
                        </button>
                    </div>
                </div>

                {/* Create form */}
                {mode === "create" && (
                    <form className={styles.createForm} onSubmit={handleCreate}>
                        <input
                            type="text"
                            className={styles.nameInput}
                            placeholder="Basket name, e.g. Flat 4B groceries"
                            aria-label="Basket name"
                            value={name}
                            maxLength={40}
                            onChange={(e) => setName(e.target.value)}
                            autoFocus
                        />

                        <div
                            className={styles.kindPicker}
                            role="group"
                            aria-label="Basket type"
                        >
                            {(["solo", "shared"] as const).map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    className={`${styles.kindOption} ${kind === value ? styles.kindOptionActive : ""}`}
                                    aria-pressed={kind === value}
                                    onClick={() => setKind(value)}
                                >
                                    {value === "solo" ? <User size={15} /> : <Users size={15} />}
                                    {value === "solo" ? "Solo" : "Shared"}
                                </button>
                            ))}
                        </div>

                        <button
                            type="submit"
                            className={styles.createBtn}
                            disabled={!currentUser || !name.trim()}
                        >
                            Create basket
                        </button>

                        {!currentUser && (
                            <p className={styles.formHint}>Sign in to create a basket.</p>
                        )}
                    </form>
                )}

                {/* Join basket form */}
                {mode === "join" && (
                    <form className={styles.joinForm} onSubmit={handleJoin}>
                        <input
                            type="text"
                            className={styles.codeInput}
                            placeholder="Invite code, e.g. ABC234"
                            aria-label="Invite code"
                            value={inviteCode}
                            maxLength={16}
                            onChange={(e) => {
                                setInviteCode(e.target.value.toUpperCase());
                                if (joinError) setJoinError(null);
                            }}
                            disabled={isJoining}
                            autoFocus
                        />

                        <button
                            type="submit"
                            className={styles.createBtn}
                            disabled={!currentUser || !inviteCode.trim() || isJoining}
                        >
                            {isJoining ? "Joining..." : "Join basket"}
                        </button>

                        {joinError && (
                            <p className={styles.formError} role="alert">
                                {joinError}
                            </p>
                        )}

                        {!currentUser && (
                            <p className={styles.formHint}>Sign in to join a basket.</p>
                        )}
                    </form>
                )}

                {error && (
                    <p className={styles.errorBanner} role="alert">
                        {error}
                    </p>
                )}

                {/* Body */}
                <div className={styles.body}>
                    {isLoading && baskets.length === 0 ? (
                        <div className={styles.loading} role="status" aria-live="polite">
                            <div className={styles.loader} aria-hidden="true">
                                <span className={styles.loaderRing} />
                                <ShoppingBasket className={styles.loaderIcon} size={22} strokeWidth={2} />
                            </div>
                            <p className={styles.loadingTitle}>Loading your baskets…</p>
                            <p className={styles.loadingSub}>Fetching your solo and shared baskets</p>
                        </div>
                    ) : visible.length > 0 ? (
                        <ul className={styles.grid}>
                            {visible.map((basket) => (
                                <BasketCard
                                    key={basket.id}
                                    basket={basket}
                                    isActive={basket.id === activeBasketId}
                                    menuOpen={openMenuId === basket.id}
                                    onToggleMenu={() =>
                                        setOpenMenuId((prev) =>
                                            prev === basket.id ? null : basket.id,
                                        )
                                    }
                                    onCloseMenu={() => setOpenMenuId(null)}
                                    onSetActive={(id) =>
                                        setActiveBasket(id, currentUser?.uid ?? null)
                                    }
                                    onDelete={handleDeleteBasket}
                                    onNavigate={onClose}
                                />
                            ))}
                        </ul>
                    ) : (
                        <div className={styles.empty}>
                            <span className={styles.emptyIcon}>
                                <ShoppingBasket size={34} strokeWidth={1.8} />
                            </span>
                            <h3>
                                {baskets.length === 0
                                    ? "No baskets yet"
                                    : `No ${filter} baskets`}
                            </h3>
                            <p>
                                {baskets.length === 0
                                    ? "Create a solo basket for yourself or a shared one to shop with others."
                                    : "Try a different filter or create a new basket."}
                            </p>
                            <Link href="/search" onClick={onClose} className={styles.browseBtn}>
                                Browse Products
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body,
    );
};

export default BasketsModal;
