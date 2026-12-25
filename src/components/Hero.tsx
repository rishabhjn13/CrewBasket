'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
    Apple,
    ArrowRight,
    Carrot,
    Cherry,
    Croissant,
    Leaf,
    Milk,
    Package,
    Search,
    ShoppingBasket,
    Timer,
    TrendingUp,
    Users,
    X,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import type { ProductSchema } from '@/types/product';
import styles from './Hero.module.css';

interface HeroProps {
    /** Used for live search suggestions. Optional: the bar works without it. */
    products?: ProductSchema[];
}

interface Option {
    key: string;
    label: string;
    kind: 'query' | 'product';
}

const EMPTY_PRODUCTS: ProductSchema[] = [];

const POPULAR_SEARCHES = ['Milk', 'Eggs', 'Tomatoes', 'Bread', 'Bananas', 'Onions'];

const PLACEHOLDERS = [
    'Search for milk…',
    'Search for fresh tomatoes…',
    'Search for eggs…',
    'Search for bread and butter…',
];

const MAX_SUGGESTIONS = 6;

const STATS: { Icon: LucideIcon; num: string; label: string }[] = [
    { Icon: Timer, num: '10 min', label: 'avg delivery' },
    { Icon: Package, num: '5,000+', label: 'products' },
    { Icon: Users, num: '2M+', label: 'happy users' },
];

const FLOATERS: {
    Icon: LucideIcon;
    x: string;
    y: string;
    rot: string;
    delay: string;
    tone: string;
}[] = [
        { Icon: Apple, x: '8%', y: '16%', rot: '-10deg', delay: '0s', tone: '#ef4444' },
        { Icon: Carrot, x: '86%', y: '12%', rot: '8deg', delay: '0.8s', tone: '#f97316' },
        { Icon: Milk, x: '4%', y: '56%', rot: '6deg', delay: '1.6s', tone: '#3b82f6' },
        { Icon: Croissant, x: '91%', y: '52%', rot: '-8deg', delay: '0.4s', tone: '#d97706' },
        { Icon: Leaf, x: '16%', y: '82%', rot: '12deg', delay: '1.2s', tone: '#00a877' },
        { Icon: Cherry, x: '80%', y: '82%', rot: '-6deg', delay: '2s', tone: '#ec4899' },
    ];

const highlight = (text: string, term: string) => {
    if (!term) return text;
    const index = text.toLowerCase().indexOf(term.toLowerCase());
    if (index === -1) return text;
    return (
        <>
            {text.slice(0, index)}
            <mark className={styles.mark}>{text.slice(index, index + term.length)}</mark>
            {text.slice(index + term.length)}
        </>
    );
};

const Hero: React.FC<HeroProps> = ({ products = EMPTY_PRODUCTS }) => {
    const router = useRouter();
    const listId = useId();
    const inputRef = useRef<HTMLInputElement>(null);

    const [query, setQuery] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [placeholderIndex, setPlaceholderIndex] = useState(0);

    const trimmed = query.trim();

    // Product-name suggestions (deduped, capped)
    const suggestions = useMemo(() => {
        const term = trimmed.toLowerCase();
        if (term.length < 2) return [];

        const seen = new Set<string>();
        const matches: string[] = [];

        for (const product of products) {
            const name = product.product_name;
            if (!name || seen.has(name)) continue;
            if (name.toLowerCase().includes(term)) {
                seen.add(name);
                matches.push(name);
                if (matches.length === MAX_SUGGESTIONS) break;
            }
        }
        return matches;
    }, [trimmed, products]);

    const options = useMemo<Option[]>(() => {
        if (!trimmed) return [];
        return [
            { key: 'query', label: trimmed, kind: 'query' },
            ...suggestions.map((name, i) => ({
                key: `product-${i}`,
                label: name,
                kind: 'product' as const,
            })),
        ];
    }, [trimmed, suggestions]);

    const showList = isOpen && options.length > 0;

    // Rotate the placeholder while the box is empty
    useEffect(() => {
        const id = window.setInterval(() => {
            setPlaceholderIndex((i) => (i + 1) % PLACEHOLDERS.length);
        }, 3000);
        return () => window.clearInterval(id);
    }, []);

    // Press "/" anywhere to jump to search
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
            const target = e.target as HTMLElement | null;
            const tag = target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
                return;
            }
            e.preventDefault();
            inputRef.current?.focus();
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const submit = (term: string) => {
        const value = term.trim();
        if (!value) return;
        setIsOpen(false);
        setActiveIndex(-1);
        router.push(`/search?q=${encodeURIComponent(value)}`);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        submit(query);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        switch (e.key) {
            case 'ArrowDown':
                if (!options.length) return;
                e.preventDefault();
                setIsOpen(true);
                setActiveIndex((i) => (i + 1) % options.length);
                break;
            case 'ArrowUp':
                if (!options.length) return;
                e.preventDefault();
                setIsOpen(true);
                setActiveIndex((i) => (i <= 0 ? options.length - 1 : i - 1));
                break;
            case 'Enter':
                if (showList && activeIndex >= 0) {
                    e.preventDefault();
                    submit(options[activeIndex].label);
                }
                break;
            case 'Escape':
                setIsOpen(false);
                setActiveIndex(-1);
                break;
        }
    };

    const clearQuery = () => {
        setQuery('');
        setActiveIndex(-1);
        inputRef.current?.focus();
    };

    return (
        <section className={styles.hero}>
            {/* Decorative background */}
            <div className={styles.decor} aria-hidden="true">
                <div className={styles.glow} />
                {FLOATERS.map(({ Icon, x, y, rot, delay, tone }, i) => (
                    <div
                        key={i}
                        className={styles.floater}
                        style={
                            {
                                '--x': x,
                                '--y': y,
                                '--rot': rot,
                                '--delay': delay,
                                '--tone': tone,
                            } as React.CSSProperties
                        }
                    >
                        <Icon size={26} strokeWidth={1.9} />
                    </div>
                ))}
            </div>

            <div className={styles.content}>
                <div className={styles.badge}>
                    <Zap size={14} strokeWidth={2.4} />
                    Delivering in 10 minutes
                </div>

                <h1 className={styles.heading}>
                    Groceries at your door, <em className={styles.headingEm}>instantly.</em>
                </h1>

                <p className={styles.subheading}>
                    Fresh produce, daily essentials, and household items — delivered before
                    you finish making your coffee.
                </p>

                {/* Search */}
                <div
                    className={styles.searchWrap}
                    onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                            setIsOpen(false);
                            setActiveIndex(-1);
                        }
                    }}
                >
                    <form className={styles.searchBar} role="search" onSubmit={handleSubmit}>
                        <Search className={styles.searchIcon} size={22} strokeWidth={2.2} aria-hidden="true" />

                        <input
                            ref={inputRef}
                            type="text"
                            role="combobox"
                            aria-label="Search products"
                            aria-autocomplete="list"
                            aria-expanded={showList}
                            aria-controls={listId}
                            aria-activedescendant={
                                showList && activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined
                            }
                            autoComplete="off"
                            spellCheck={false}
                            placeholder={PLACEHOLDERS[placeholderIndex]}
                            value={query}
                            onChange={(e) => {
                                setQuery(e.target.value);
                                setIsOpen(true);
                                setActiveIndex(-1);
                            }}
                            onFocus={() => setIsOpen(true)}
                            onKeyDown={handleKeyDown}
                            className={styles.searchInput}
                        />

                        {query ? (
                            <button
                                type="button"
                                className={styles.clearBtn}
                                onClick={clearQuery}
                                aria-label="Clear search"
                            >
                                <X size={18} strokeWidth={2.4} />
                            </button>
                        ) : (
                            <kbd className={styles.kbd} aria-hidden="true">/</kbd>
                        )}

                        <button type="submit" className={styles.searchBtn} aria-label="Search">
                            <span className={styles.btnText}>Search</span>
                            <ArrowRight size={18} strokeWidth={2.4} className={styles.btnIcon} />
                        </button>
                    </form>

                    {showList && (
                        <div className={styles.dropdown} onMouseDown={(e) => e.preventDefault()}>
                            <ul id={listId} role="listbox" aria-label="Search suggestions" className={styles.list}>
                                {options.map((option, index) => (
                                    <li
                                        key={option.key}
                                        id={`${listId}-opt-${index}`}
                                        role="option"
                                        aria-selected={index === activeIndex}
                                        className={`${styles.option} ${index === activeIndex ? styles.optionActive : ''}`}
                                        onMouseEnter={() => setActiveIndex(index)}
                                        onClick={() => submit(option.label)}
                                    >
                                        <span className={styles.optionIcon}>
                                            {option.kind === 'query' ? (
                                                <Search size={16} strokeWidth={2.2} />
                                            ) : (
                                                <ShoppingBasket size={16} strokeWidth={2.2} />
                                            )}
                                        </span>
                                        <span className={styles.optionLabel}>
                                            {option.kind === 'query' ? (
                                                <>
                                                    Search for <strong>“{option.label}”</strong>
                                                </>
                                            ) : (
                                                highlight(option.label, trimmed)
                                            )}
                                        </span>
                                        <ArrowRight className={styles.optionArrow} size={16} strokeWidth={2.2} aria-hidden="true" />
                                    </li>
                                ))}
                            </ul>

                            <div className={styles.hint} aria-hidden="true">
                                <span>↑↓ navigate</span>
                                <span>Enter select</span>
                                <span>Esc close</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Popular searches */}
                <div className={styles.chips}>
                    <span className={styles.chipsLabel}>
                        <TrendingUp size={15} strokeWidth={2.2} />
                        Popular
                    </span>
                    {POPULAR_SEARCHES.map((term) => (
                        <button
                            key={term}
                            type="button"
                            className={styles.chip}
                            onClick={() => submit(term)}
                        >
                            {term}
                        </button>
                    ))}
                </div>

                {/* Stats */}
                <div className={styles.stats}>
                    {STATS.map(({ Icon, num, label }) => (
                        <div key={label} className={styles.stat}>
                            <Icon size={18} strokeWidth={2.2} />
                            <span>
                                <strong>{num}</strong> {label}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default Hero;