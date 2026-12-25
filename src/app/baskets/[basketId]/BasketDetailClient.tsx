"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowLeft,
    Check,
    Copy,
    Lock,
    Minus,
    Plus,
    ShoppingBasket,
    Trash2,
    User,
    UserPlus,
    Users,
    X,
} from "lucide-react";
import { parsePrice, useBasketStore } from "@/store/useBasketStore";
import { summarizeBasket, useBasketsStore } from "@/store/useBasketsStore";
import { useAuthStore } from "@/store/useAuthStore";
import type { BasketDetailClientProps, BasketLineItem } from "@/types/basket";
import styles from "./BasketDetail.module.css";

const initials = (name: string) =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");

const ItemImage: React.FC<{ src?: string; alt: string }> = ({ src, alt }) => {
    const [failed, setFailed] = useState(false);
    console.log("Src is:", src);
    if (!src || failed) {
        return <ShoppingBasket size={28} strokeWidth={1.8} aria-hidden="true" />;
    } 

    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={src}
            alt={alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
        />
    );
};

const MemberBadgeAvatar: React.FC<{
    displayName: string;
    photoURL?: string | null;
}> = ({ displayName, photoURL }) => {
    const [failed, setFailed] = useState(false);
    if (photoURL && !failed) {
        return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
                src={photoURL}
                alt={displayName}
                className={styles.avatarImg}
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
            />
        );
    }
    return <span className={styles.avatar}>{initials(displayName)}</span>;
};

const BasketDetailClient: React.FC<BasketDetailClientProps> = ({ basketId }) => {
    const router = useRouter();
    const currentUser = useAuthStore((s) => s.user);

    const basket = useBasketsStore((state) =>
        state.baskets.find((b) => b.id === basketId),
    );
    const fetchBasketItems = useBasketsStore((state) => state.fetchBasketItems);
    const updateQuantity = useBasketsStore((state) => state.updateQuantity);
    const removeItem = useBasketsStore((state) => state.removeItem);
    const addMember = useBasketsStore((state) => state.addMember);
    const removeMember = useBasketsStore((state) => state.removeMember);
    const setBasketStatus = useBasketsStore((state) => state.setBasketStatus);

    const activeBasketId = useBasketStore((state) => state.activeBasketId);
    const initializeBasket = useBasketStore((state) => state.initializeBasket);

    const [copied, setCopied] = useState(false);
    const [memberName, setMemberName] = useState("");
    const [memberUid, setMemberUid] = useState("");

    useEffect(() => {
        if (currentUser?.uid && basketId) {
            void fetchBasketItems(basketId, currentUser.uid);
        }
    }, [basketId, currentUser?.uid, fetchBasketItems]);

    if (!basket) {
        return (
            <main className={styles.page}>
                <div className={styles.notFound}>
                    <span className={styles.notFoundIcon}>
                        <ShoppingBasket size={34} strokeWidth={1.8} />
                    </span>
                    <h1>Basket not found</h1>
                    <p>It may have been deleted, or you may not be a member of it.</p>
                    <Link href="/" className={styles.primaryLink}>
                        Back to home
                    </Link>
                </div>
            </main>
        );
    }

    const isShared = basket.kind === "shared";
    const isEditable = basket.status === "open";
    const isCurrentActive = activeBasketId === basket.id;
    const summary = summarizeBasket(basket);

    const memberNameByUid = (uid: string) =>
        basket.members.find((m) => m.uid === uid)?.displayName ?? "Someone";

    const copyInvite = async () => {
        if (!basket.inviteCode) return;
        try {
            await navigator.clipboard.writeText(basket.inviteCode);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard unavailable
        }
    };

    const handleActivateBasket = async () => {
        await initializeBasket(currentUser?.uid ?? basket.ownerUid, basket.id);
    };

    const handleAddMember = (e: React.FormEvent) => {
        e.preventDefault();
        const cleanName = memberName.trim();
        if (!cleanName || !isShared) return;
        const cleanUid =
            memberUid.trim() || `usr_${Date.now().toString(36).slice(-6)}`;
        addMember(basket.id, {
            uid: cleanUid,
            displayName: cleanName,
            photoURL: null,
        });
        setMemberName("");
        setMemberUid("");
    };

    const renderItem = (item: BasketLineItem) => {
        const unitPrice = parsePrice(item.discounted_price);
        const mrp = parsePrice(item.actual_price);

        return (
            <li key={item.product_id} className={styles.item}>
                <div className={styles.itemImage}>
                    <ItemImage src={item.img_link} alt={item.product_name} />
                </div>

                <div className={styles.itemDetails}>
                    <h3>{item.product_name}</h3>
                    <p className={styles.itemPrice}>
                        ₹{unitPrice.toLocaleString("en-IN")}
                        {mrp > unitPrice && (
                            <span className={styles.strikePrice}>
                                ₹{mrp.toLocaleString("en-IN")}
                            </span>
                        )}
                    </p>
                    {isShared && (
                        <p className={styles.addedBy}>
                            Added by {memberNameByUid(item.addedByUid)}
                        </p>
                    )}

                    <div className={styles.quantity}>
                        <button
                            type="button"
                            onClick={() =>
                                updateQuantity(
                                    basket.id,
                                    item.product_id,
                                    item.quantity - 1,
                                    currentUser?.uid,
                                )
                            }
                            disabled={!isEditable || item.quantity <= 1}
                            aria-label="Decrease quantity"
                        >
                            <Minus size={15} strokeWidth={2.6} />
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button
                            type="button"
                            onClick={() =>
                                updateQuantity(
                                    basket.id,
                                    item.product_id,
                                    item.quantity + 1,
                                    currentUser?.uid,
                                )
                            }
                            disabled={!isEditable}
                            aria-label="Increase quantity"
                        >
                            <Plus size={15} strokeWidth={2.6} />
                        </button>
                    </div>
                </div>

                <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() =>
                        removeItem(basket.id, item.product_id, currentUser?.uid)
                    }
                    disabled={!isEditable}
                    aria-label={`Remove ${item.product_name}`}
                >
                    <Trash2 size={16} strokeWidth={2.2} />
                    Remove
                </button>
            </li>
        );
    };

    return (
        <main className={styles.page}>
            <Link href="/" className={styles.back}>
                <ArrowLeft size={16} strokeWidth={2.4} />
                Back to shopping
            </Link>

            {/* Header */}
            <header className={styles.header}>
                <div>
                    <span
                        className={`${styles.kindBadge} ${isShared ? styles.kindShared : ""}`}
                    >
                        {isShared ? (
                            <Users size={14} strokeWidth={2.4} />
                        ) : (
                            <User size={14} strokeWidth={2.4} />
                        )}
                        {isShared ? "Shared basket" : "Solo basket"}
                    </span>

                    <h1 className={styles.title}>{basket.name}</h1>

                    <p className={styles.metaLine}>
                        Status: <strong>{basket.status}</strong> · Owner:{" "}
                        <strong>{memberNameByUid(basket.ownerUid)}</strong>
                    </p>
                </div>

                <div className={styles.headerActions}>
                    <button
                        type="button"
                        className={styles.activeToggleBtn}
                        onClick={handleActivateBasket}
                        disabled={isCurrentActive}
                    >
                        {isCurrentActive ? "Active Basket" : "Set as Active"}
                    </button>

                    <label className={styles.statusSelectWrap}>
                        <span>Status</span>
                        <select
                            value={basket.status}
                            onChange={(e) =>
                                setBasketStatus(
                                    basket.id,
                                    e.target.value as "open" | "locked" | "ordered",
                                )
                            }
                            aria-label="Basket status"
                        >
                            <option value="open">Open</option>
                            <option value="locked">Locked</option>
                            <option value="ordered">Ordered</option>
                        </select>
                    </label>

                    {!isEditable && (
                        <span className={styles.statusTag}>
                            <Lock size={14} strokeWidth={2.4} />
                            {basket.status === "locked"
                                ? "Edits locked for checkout"
                                : "Order placed — edits blocked"}
                        </span>
                    )}
                </div>
            </header>

            <div className={styles.layout}>
                {/* Items */}
                <section className={styles.itemsCard} aria-label="Basket items">
                    {basket.items.length > 0 ? (
                        <ul className={styles.items}>{basket.items.map(renderItem)}</ul>
                    ) : (
                        <div className={styles.empty}>
                            <span className={styles.notFoundIcon}>
                                <ShoppingBasket size={34} strokeWidth={1.8} />
                            </span>
                            <h2>This basket is empty</h2>
                            <p>Add products from search and they will show up here.</p>
                            <Link href="/search" className={styles.primaryLink}>
                                Browse Products
                            </Link>
                        </div>
                    )}
                </section>

                {/* Side column */}
                <aside className={styles.side}>
                    <section className={styles.card} aria-label="Order summary">
                        <h2 className={styles.cardTitle}>Summary</h2>

                        <div className={styles.row}>
                            <span>Items</span>
                            <span>{summary.itemCount}</span>
                        </div>
                        <div className={styles.row}>
                            <span>Subtotal</span>
                            <span>₹{summary.subtotal.toFixed(2)}</span>
                        </div>
                        <div className={styles.row}>
                            <span>Delivery Fee</span>
                            {summary.deliveryFee === 0 ? (
                                <span className={styles.free}>FREE</span>
                            ) : (
                                <span>₹{summary.deliveryFee}</span>
                            )}
                        </div>
                        <div className={`${styles.row} ${styles.totalRow}`}>
                            <span>Total</span>
                            <span>₹{summary.total.toFixed(2)}</span>
                        </div>

                        {summary.itemCount > 0 && summary.amountToFreeDelivery > 0 && (
                            <p className={styles.hint}>
                                Add ₹{summary.amountToFreeDelivery.toFixed(0)} more for free
                                delivery
                            </p>
                        )}

                        <button
                            type="button"
                            className={styles.checkoutBtn}
                            disabled={summary.itemCount === 0 || basket.status === "ordered"}
                            onClick={() => router.push(`/checkout?basket=${basket.id}`)}
                        >
                            Proceed to Checkout
                        </button>
                    </section>

                    <section className={styles.card} aria-label="Members">
                        <h2 className={styles.cardTitle}>
                            {isShared ? `Members (${basket.members.length})` : "Owner"}
                        </h2>

                        <ul className={styles.members}>
                            {basket.members.map((member) => {
                                const isOwner = member.uid === basket.ownerUid;
                                return (
                                    <li key={member.uid} className={styles.member}>
                                        <MemberBadgeAvatar
                                            displayName={member.displayName}
                                            photoURL={member.photoURL}
                                        />
                                        <span className={styles.memberName}>
                                            {member.displayName}
                                        </span>
                                        {isOwner ? (
                                            <span className={styles.hostTag}>Host</span>
                                        ) : (
                                            isShared && (
                                                <button
                                                    type="button"
                                                    className={styles.removeMemberBtn}
                                                    onClick={() => removeMember(basket.id, member.uid)}
                                                    aria-label={`Remove ${member.displayName}`}
                                                >
                                                    <X size={14} />
                                                </button>
                                            )
                                        )}
                                    </li>
                                );
                            })}
                        </ul>

                        {isShared && (
                            <form className={styles.addMemberForm} onSubmit={handleAddMember}>
                                <input
                                    type="text"
                                    className={styles.memberInput}
                                    placeholder="Member name"
                                    aria-label="Member display name"
                                    value={memberName}
                                    onChange={(e) => setMemberName(e.target.value)}
                                />
                                <input
                                    type="text"
                                    className={styles.memberInput}
                                    placeholder="User ID (optional)"
                                    aria-label="Member user ID"
                                    value={memberUid}
                                    onChange={(e) => setMemberUid(e.target.value)}
                                />
                                <button
                                    type="submit"
                                    className={styles.addMemberBtn}
                                    disabled={!memberName.trim()}
                                >
                                    <UserPlus size={15} />
                                    Add member
                                </button>
                            </form>
                        )}

                        {isShared && basket.inviteCode && (
                            <div className={styles.invite}>
                                <div>
                                    <p className={styles.inviteLabel}>Invite code</p>
                                    <p className={styles.inviteCode}>{basket.inviteCode}</p>
                                </div>
                                <button
                                    type="button"
                                    className={styles.copyBtn}
                                    onClick={copyInvite}
                                    aria-label="Copy invite code"
                                >
                                    {copied ? (
                                        <Check size={16} strokeWidth={2.6} />
                                    ) : (
                                        <Copy size={16} strokeWidth={2.2} />
                                    )}
                                    {copied ? "Copied" : "Copy"}
                                </button>
                            </div>
                        )}
                    </section>
                </aside>
            </div>
        </main>
    );
};

export default BasketDetailClient;