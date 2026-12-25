'use client';

import React from 'react';
import {
    Apple,
    Baby,
    Candy,
    Carrot,
    Croissant,
    CupSoda,
    Drumstick,
    Flame,
    IceCreamCone,
    LayoutGrid,
    Milk,
    PawPrint,
    Popcorn,
    ShoppingBasket,
    Soup,
    Sparkles,
    SprayCan,
    Wheat,
    type LucideIcon,
} from 'lucide-react';
import styles from './CategoryStrip.module.css';
import generatedCategories from '../../data/categories.json';

export interface Category {
    id: string;
    name: string;
    count: string;
}

export const CATEGORIES: Category[] = generatedCategories;

interface CategoryStripProps {
    onSelect?: (category: Category) => void;
    /** "compact" renders small boxes with a slim heading, meant to sit under the hero search. */
    variant?: 'default' | 'compact';
}

// First match wins, so keep the more specific rules at the top.
const ICON_RULES: [RegExp, LucideIcon][] = [
    [/\bbaby/i, Baby],
    [/\bpet/i, PawPrint],
    [/clean|household|detergent/i, SprayCan],
    [/personal|beauty|hygiene|\bcare\b/i, Sparkles],
    [/frozen|\bice[ -]?cream/i, IceCreamCone],
    [/fruit/i, Apple],
    [/veg(etable|gie)/i, Carrot],
    [/dairy|\bmilk|\beggs?\b/i, Milk],
    [/bakery|\bbread|cake/i, Croissant],
    [/meat|chicken|fish|seafood/i, Drumstick],
    [/beverage|drink|juice|\btea\b|coffee/i, CupSoda],
    [/chocolate|sweet|dessert/i, Candy],
    [/snack|chips|namkeen|biscuit|munch/i, Popcorn],
    [/instant|noodle|ready/i, Soup],
    [/masala|spice|\boils?\b|ghee/i, Flame],
    [/staple|atta|\brice\b|\bdal\b|grain|pulse|flour/i, Wheat],
];

const getIcon = (name: string) =>
    ICON_RULES.find(([pattern]) => pattern.test(name))?.[1] ?? ShoppingBasket;

const TINTS = ['#2e9e5b', '#e8890c', '#d9485f', '#3b7ddd', '#8a5cd1', '#0f9d9a'];

const CategoryStrip: React.FC<CategoryStripProps> = ({ onSelect, variant = 'default' }) => {
    const isCompact = variant === 'compact';

    return (
        <section
            className={`${styles.section} ${isCompact ? styles.compact : ''}`}
            id="categories"
        >
            <div className={styles.inner}>
                {isCompact ? (
                    <h2 className={styles.compactTitle}>
                        <LayoutGrid size={18} strokeWidth={2.2} aria-hidden="true" />
                        Browse by category
                    </h2>
                ) : (
                    <>
                        <div className="section-tag">Browse by category</div>
                        <h2 className="section-title">What do you need today?</h2>
                        <p className="section-sub">
                            From snacks to staples, everything in one place.
                        </p>
                    </>
                )}

                <ul className={styles.grid}>
                    {CATEGORIES.map((cat, index) => {
                        const Icon = getIcon(cat.name);

                        return (
                            <li key={cat.id}>
                                <button
                                    type="button"
                                    className={styles.card}
                                    style={{ '--tint': TINTS[index % TINTS.length] } as React.CSSProperties}
                                    onClick={() => onSelect?.(cat)}
                                    aria-label={`Browse ${cat.name}, ${cat.count} items`}
                                >
                                    <span className={styles.icon} aria-hidden="true">
                                        <Icon size="1em" strokeWidth={1.75} />
                                    </span>
                                    <span className={styles.name}>{cat.name}</span>
                                    <span className={styles.count}>{cat.count} items</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
};

export default CategoryStrip;