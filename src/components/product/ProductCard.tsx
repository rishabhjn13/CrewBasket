'use client';

import React, { useEffect, useRef, useState } from 'react';
import styles from './ProductCard.module.css';
import type { Basket } from '@/types/basket';
import { toBasketItem } from '@/types/basket';
import type { ProductSchema } from '@/types/product';
import { useBasketsStore } from '@/store/useBasketsStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Menu, ShoppingBasket } from 'lucide-react';
import { parseNumber, formatCategory, formatCount, formatPrice } from '@/utils/helpers';
import { useBasketStore } from '@/store/useBasketStore';

interface ProductCardProps {
    product: ProductSchema;
    onAddToBasket?: (productId: string) => void;
    /** Called when the image or title is clicked, e.g. to open the detail modal */
    onOpen?: (product: ProductSchema) => void;
}

const DELIVERY_ETA = '8 mins';



const ProductCard: React.FC<ProductCardProps> = ({ product, onAddToBasket, onOpen }) => {
    const [added, setAdded] = useState(false);
    const [wishlisted, setWishlisted] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [addToOpen, setAddToOpen] = useState(false);
    const [addedBasketLabel, setAddedBasketLabel] = useState<string | null>(null);

    const baskets = useBasketsStore((state) => state.baskets);
    const addItem = useBasketStore((state) => state.addItem)
    const addItemToBasket = useBasketsStore((state) => state.addItem);
    // const fetchBaskets = useBasketsStore((state) => state.fetchBaskets);
    const isLoadingBaskets = useBasketsStore((state) => state.isLoading);
    const currentUid = useAuthStore((state) => state.user?.uid);

    const price = parseNumber(product.discounted_price);
    const mrp = parseNumber(product.actual_price);
    const hasPrice = !Number.isNaN(price);
    const hasDiscount = hasPrice && !Number.isNaN(mrp) && price < mrp;

    const storedDiscount = parseNumber(product.discount_percentage);
    const discountPercentage = hasDiscount
        ? Number.isNaN(storedDiscount)
            ? Math.floor(((mrp - price) / mrp) * 100)
            : Math.round(storedDiscount)
        : 0;
    const savings = hasDiscount ? mrp - price : 0;

    const rating = parseNumber(product.rating);
    const ratingCount = parseNumber(product.rating_count);
    const hasRating = !Number.isNaN(rating);

    const categoryLabel = formatCategory(product.category);
    const subtitle = product.about_product?.trim();
    const menuWrapRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!menuOpen) return;

        const handleOutsideClick = (event: MouseEvent) => {
            if (
                menuWrapRef.current &&
                !menuWrapRef.current.contains(event.target as Node)
            ) {
                setAddToOpen(false);
                setMenuOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setAddToOpen(false);
                setMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [menuOpen]);

    const handleAddToBasket = (event: React.MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        addItem(toBasketItem(product));
        onAddToBasket?.(product.product_id);
        setAdded(true);
        setTimeout(() => setAdded(false), 1800);
    };

    const handleToggleMenu = (event: React.MouseEvent) => {
        event.stopPropagation();
        setMenuOpen((prev) => {
            const next = !prev;
            if (!next) setAddToOpen(false);
            return next;
        });
    };

    const handleToggleAddTo = (event: React.MouseEvent) => {
        event.stopPropagation();
        const nextOpen = !addToOpen;
        setAddToOpen(nextOpen);
        if (nextOpen && currentUid) {
            // void fetchBaskets(currentUid);
        }
    };

    const handleSelectBasket = (event: React.MouseEvent, basket: Basket) => {
        event.stopPropagation();
        if (basket.status !== 'open') return;
        const actorUid = currentUid ?? basket.ownerUid;
        void addItemToBasket(basket.id, toBasketItem(product), actorUid);
        onAddToBasket?.(product.product_id);
        setAddedBasketLabel(basket.name);
        setAddToOpen(false);
        setMenuOpen(false);
        setTimeout(() => setAddedBasketLabel(null), 1800);
    };

    const openDetails = () => onOpen?.(product);

    const handleTitleKeyDown = (event: React.KeyboardEvent<HTMLHeadingElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openDetails();
        }
    };

    return (
        <article
            className={styles.card}
            onClick={() => {
                if (menuOpen) {
                    setAddToOpen(false);
                    setMenuOpen(false);
                }
                openDetails();
            }}
        >
            {/* Media frame */}
            <div className={styles.media}>
                {product.img_link && !imageFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        className={styles.image}
                        src={product.img_link}
                        alt={product.product_name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setImageFailed(true)}
                    />
                ) : (
                    <div className={styles.placeholder} aria-hidden="true">
                        <ShoppingBasket size={56} />
                    </div>
                )}

                {/* Top-left: ETA + discount */}
                <div className={styles.badgeStack}>
                    <span className={styles.etaChip}>
                        <svg className={styles.etaIcon} viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z" fill="currentColor" />
                        </svg>
                        {DELIVERY_ETA}
                    </span>
                    {discountPercentage > 0 && (
                        <span className={styles.discountPill}>{discountPercentage}% OFF</span>
                    )}
                </div>

                {/* Top-right: wishlist (must not open the details) */}
                <button
                    type="button"
                    className={`${styles.wishBtn} ${wishlisted ? styles.wishBtnActive : ''}`}
                    onClick={(event) => {
                        event.stopPropagation();
                        setWishlisted((value) => !value);
                    }}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    aria-pressed={wishlisted}
                >
                    <svg viewBox="0 0 24 24" className={styles.wishIcon} aria-hidden="true">
                        <path
                            d="M12 21s-7.5-4.6-9.5-9.2C1.1 8.6 3 5 6.5 5c2 0 3.4 1.1 4.2 2.4h.6C12.1 6.1 13.5 5 15.5 5 19 5 20.9 8.6 21.5 11.8 19.5 16.4 12 21 12 21z"
                            fill={wishlisted ? 'currentColor' : 'none'}
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinejoin="round"
                        />
                    </svg>
                </button>
            </div>

            {/* Category + rating */}
            {(categoryLabel || hasRating) && (
                <div className={styles.metaRow}>
                    <span className={styles.unit}>{categoryLabel}</span>
                    {hasRating && (
                        <span className={styles.rating}>
                            <svg viewBox="0 0 24 24" className={styles.starIcon} aria-hidden="true">
                                <path
                                    d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5z"
                                    fill="currentColor"
                                />
                            </svg>
                            <span className={styles.ratingValue}>{rating.toFixed(1)}</span>
                            {!Number.isNaN(ratingCount) && (
                                <span className={styles.ratingCount}>({formatCount(ratingCount)})</span>
                            )}
                        </span>
                    )}
                </div>
            )}

            {/* Title + subtitle */}
            <div className={styles.info}>
                <h3
                    className={styles.name}
                    onKeyDown={onOpen ? handleTitleKeyDown : undefined}
                    role={onOpen ? 'button' : undefined}
                    tabIndex={onOpen ? 0 : undefined}
                >
                    {product.product_name}
                </h3>
                {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
                {addedBasketLabel && (
                    <p className={styles.basketFeedback} role="status">
                        Added to {addedBasketLabel}
                    </p>
                )}
            </div>

            {/* Price + CTA + Hamburger menu */}
            <div className={styles.footer}>
                <div className={styles.priceBlock}>
                    <div className={styles.priceRow}>
                        <span className={styles.price}>
                            {hasPrice ? formatPrice(price) : product.discounted_price}
                        </span>
                    </div>
                    {hasDiscount && (
                        <div className={styles.mrpBlock}>
                            <span className={styles.mrp}>{formatPrice(mrp)}</span>
                            <span className={styles.save}>Save {formatPrice(savings)}</span>
                        </div>
                    )}
                </div>

                <div className={styles.actionsGroup} onClick={(e) => e.stopPropagation()}>
                    <button
                        type="button"
                        className={`${styles.addBtn} ${added ? styles.addBtnAdded : ''}`}
                        onClick={handleAddToBasket}
                        aria-label={`Add ${product.product_name} to basket`}
                    >
                        <span>{added ? 'ADDED' : 'ADD'}</span>
                        <span className={styles.addIcon} aria-hidden="true">{added ? '✓' : '+'}</span>
                    </button>

                    <div className={styles.menuWrap} ref={menuWrapRef}>
                        <button
                            type="button"
                            className={styles.hamburgerBtn}
                            onClick={handleToggleMenu}
                            aria-label={`More options for ${product.product_name}`}
                            aria-expanded={menuOpen}
                            aria-haspopup="menu"
                        >
                            <Menu size={16} strokeWidth={2.2} aria-hidden="true" />
                        </button>

                        {menuOpen && (
                            <div
                                className={styles.menuDropdown}
                                role="menu"
                                aria-label="Product actions"
                            >
                                <button
                                    type="button"
                                    role="menuitem"
                                    className={styles.menuOption}
                                    onClick={handleToggleAddTo}
                                    aria-expanded={addToOpen}
                                >
                                    <span>Add to</span>
                                    <span aria-hidden="true">›</span>
                                </button>

                                {onOpen && (
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className={styles.menuOption}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setAddToOpen(false);
                                            setMenuOpen(false);
                                            openDetails();
                                        }}
                                    >
                                        View details
                                    </button>
                                )}

                                <button
                                    type="button"
                                    role="menuitem"
                                    className={styles.menuOption}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setWishlisted((value) => !value);
                                        setAddToOpen(false);
                                        setMenuOpen(false);
                                    }}
                                >
                                    {wishlisted ? 'Remove wishlist' : 'Save to wishlist'}
                                </button>

                                {addToOpen && (
                                    <div
                                        className={styles.adjacentBasketsMenu}
                                        role="menu"
                                        aria-label="Choose basket"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        {isLoadingBaskets && baskets.length === 0 ? (
                                            <p className={styles.emptyBasketsMsg}>Loading baskets…</p>
                                        ) : baskets.length > 0 ? (
                                            baskets.map((basket) => {
                                                const isOpen = basket.status === 'open';
                                                return (
                                                    <button
                                                        key={basket.id}
                                                        type="button"
                                                        role="menuitem"
                                                        className={styles.basketChoiceBtn}
                                                        disabled={!isOpen}
                                                        onClick={(e) => handleSelectBasket(e, basket)}
                                                    >
                                                        <span className={styles.basketChoiceName}>
                                                            {basket.name}
                                                        </span>
                                                        <span className={styles.basketChoiceMeta}>
                                                            {isOpen ? basket.kind : basket.status}
                                                        </span>
                                                    </button>
                                                );
                                            })
                                        ) : (
                                            <p className={styles.emptyBasketsMsg}>No baskets available</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </article>
    );
};

export default ProductCard;