'use client';

import Fuse, { IFuseOptions } from 'fuse.js';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import {
    ArrowUpDown,
    ChevronDown,
    IndianRupee,
    LayoutGrid,
    RotateCcw,
    Search,
    SearchX,
    SlidersHorizontal,
    Star,
    X,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import ProductCard from '../../components/product/ProductCard';
import styles from './Search.module.css';
import { fetchAllProducts } from '@/services/aws/products-client';
import { ProductSchema } from '@/types/basket';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ProductDetailModal from '../../components/product/ProductDetailModal';
import { formatCategory, getPrice, getRating, getTopCategory } from '@/utils/helpers';
import { Toaster } from 'react-hot-toast';


const ALL_CATEGORIES = 'All';

const SORT_OPTIONS = [
    { value: 'relevance', label: 'Relevance' },
    { value: 'price-asc', label: 'Price: Low → High' },
    { value: 'price-desc', label: 'Price: High → Low' },
    { value: 'rating', label: 'Top Rated' },
    { value: 'name', label: 'Name A–Z' },
] as const;

const RATING_OPTIONS = [0, 3, 4, 4.5] as const;

type SortValue = typeof SORT_OPTIONS[number]['value'];

const FUSE_OPTIONS: IFuseOptions<ProductSchema> = {
    keys: [
        { name: 'product_name', weight: 0.7 },
        { name: 'category', weight: 0.3 },
    ],
    threshold: 0.35,
    includeScore: true,
    minMatchCharLength: 1,
};

/** Five stars, filled up to the whole number of `value`. */
function RatingStars({ value }: { value: number }) {
    const filled = Math.floor(value);

    return (
        <span className={styles.stars} aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => (
                <Star
                    key={n}
                    size={14}
                    strokeWidth={2}
                    fill={n <= filled ? 'currentColor' : 'none'}
                />
            ))}
        </span>
    );
}

export default function SearchClient() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const searchInputRef = useRef<HTMLInputElement>(null);

    const initialQuery = searchParams.get('q') ?? '';

    const [allProducts, setAllProducts] = useState<ProductSchema[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [inputValue, setInputValue] = useState(initialQuery);
    const [activeQuery, setActiveQuery] = useState(initialQuery);
    const [category, setCategory] = useState<string>(ALL_CATEGORIES);
    const [sortBy, setSortBy] = useState<SortValue>('relevance');
    const [minPrice, setMinPrice] = useState<string>('');
    const [maxPrice, setMaxPrice] = useState<string>('');
    const [minRating, setMinRating] = useState<number>(0);
    const [filtersOpen, setFiltersOpen] = useState(false); // small screens only
    const [, startTransition] = useTransition();

    // Product detail modal
    const [selectedProduct, setSelectedProduct] = useState<ProductSchema | null>(null);
    const closeModal = useCallback(() => setSelectedProduct(null), []);

    const relatedProducts = useMemo(() => {
        if (!selectedProduct) return [];
        const top = getTopCategory(selectedProduct.category);
        return allProducts
            .filter((p) => p.product_id !== selectedProduct.product_id && getTopCategory(p.category) === top)
            .slice(0, 4);
    }, [selectedProduct, allProducts]);

    useEffect(() => {
        fetchAllProducts()
            .then((products) => {
                setAllProducts(products);
                setIsLoading(false);
            })
            .catch((error) => {
                console.error('[FETCH] fetchAllProducts threw an error:', error);
                setIsLoading(false);
            });
    }, []);

    const fuse = useMemo(() => {
        if (allProducts.length === 0) {
            return new Fuse([], FUSE_OPTIONS);
        }
        return new Fuse(allProducts, FUSE_OPTIONS);
    }, [allProducts]);

    // Products matching the text query (before category/price/rating filters)
    const searchPool = useMemo<ProductSchema[]>(() => {
        if (activeQuery.trim().length > 0) {
            return fuse.search(activeQuery).map((r) => r.item);
        }
        return allProducts;
    }, [activeQuery, fuse, allProducts]);

    // Categories come from the data itself: top-level segment of `category`, biggest first
    const categoryOptions = useMemo(() => {
        const totals = new Map<string, number>();
        allProducts.forEach((p) => {
            const top = getTopCategory(p.category);
            if (top) totals.set(top, (totals.get(top) ?? 0) + 1);
        });

        const counts = new Map<string, number>();
        searchPool.forEach((p) => {
            const top = getTopCategory(p.category);
            if (top) counts.set(top, (counts.get(top) ?? 0) + 1);
        });

        const keys = [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([key]) => key);

        return [
            { key: ALL_CATEGORIES, label: ALL_CATEGORIES, count: searchPool.length },
            ...keys.map((key) => ({ key, label: formatCategory(key), count: counts.get(key) ?? 0 })),
        ];
    }, [allProducts, searchPool]);

    const results = useMemo<ProductSchema[]>(() => {
        let pool = [...searchPool];

        // Category filter
        if (category !== ALL_CATEGORIES) {
            pool = pool.filter((p) => getTopCategory(p.category) === category);
        }

        // Price filter (on the discounted price)
        const min = minPrice !== '' ? Number(minPrice) : -Infinity;
        const max = maxPrice !== '' ? Number(maxPrice) : Infinity;
        pool = pool.filter((p) => {
            const price = getPrice(p);
            return !Number.isNaN(price) && price >= min && price <= max;
        });

        // Minimum rating filter
        pool = pool.filter((p) => getRating(p) >= minRating);

        // Sort
        const sorted = [...pool];
        switch (sortBy) {
            case 'price-asc': sorted.sort((a, b) => getPrice(a) - getPrice(b)); break;
            case 'price-desc': sorted.sort((a, b) => getPrice(b) - getPrice(a)); break;
            case 'name': sorted.sort((a, b) => a.product_name.localeCompare(b.product_name)); break;
            case 'rating': sorted.sort((a, b) => getRating(b) - getRating(a)); break;
        }

        return sorted;
    }, [searchPool, category, minPrice, maxPrice, minRating, sortBy]);

    const applyQuery = useCallback((q: string) => {
        setActiveQuery(q);
        startTransition(() => {
            const params = new URLSearchParams(searchParams.toString());
            if (q) params.set('q', q);
            else params.delete('q');
            router.replace(`?${params.toString()}`, { scroll: false });
        });
    }, [router, searchParams]);

    const handleSearch = useCallback(() => applyQuery(inputValue.trim()), [applyQuery, inputValue]);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setInputValue(value);

        // Deleting all the text shows all products again
        if (value === '' && activeQuery !== '') applyQuery('');
    }, [activeQuery, applyQuery]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') handleSearch();
    }, [handleSearch]);

    const handleClearInput = useCallback(() => {
        setInputValue('');
        if (activeQuery !== '') applyQuery('');
        searchInputRef.current?.focus();
    }, [activeQuery, applyQuery]);

    const clearAll = useCallback(() => {
        setInputValue('');
        setActiveQuery('');
        setCategory(ALL_CATEGORIES);
        setMinPrice('');
        setMaxPrice('');
        setMinRating(0);
        setSortBy('relevance');
        router.replace('?', { scroll: false });
    }, [router]);

    const activeFilterTags = useMemo(() => {
        const tags: { key: string; label: string; remove: () => void }[] = [];
        if (category !== ALL_CATEGORIES) {
            tags.push({ key: 'cat', label: formatCategory(category), remove: () => setCategory(ALL_CATEGORIES) });
        }
        if (minPrice !== '') tags.push({ key: 'min', label: `Min ₹${minPrice}`, remove: () => setMinPrice('') });
        if (maxPrice !== '') tags.push({ key: 'max', label: `Max ₹${maxPrice}`, remove: () => setMaxPrice('') });
        if (minRating > 0) tags.push({ key: 'rating', label: `${minRating}+ stars`, remove: () => setMinRating(0) });
        return tags;
    }, [category, minPrice, maxPrice, minRating]);

    if (isLoading) {
        return (
            <>
                <Navbar />
                <div className={styles.loadingContainer}>
                    <LoadingSpinner />
                </div>
            </>
        );
    }

    return (
        <>
            <Navbar />
            <Toaster position="top-right" reverseOrder={false} />
            <main className={styles.page}>
                <header className={styles.hero}>
                    <div className={styles.heroInner}>
                        <h1 className={styles.heroTitle}>Find your groceries</h1>
                        <p className={styles.heroSubtitle}>
                            {allProducts.length > 0
                                ? `Search ${allProducts.length} products, from fresh produce to pantry staples.`
                                : 'Search for products and categories.'}
                        </p>

                        <div className={styles.searchContainer}>
                            <Search className={styles.searchIcon} size={22} strokeWidth={2.2} aria-hidden="true" />
                            <input
                                ref={searchInputRef}
                                type="search"
                                className={styles.searchInput}
                                placeholder="Search for products, categories…"
                                value={inputValue}
                                onChange={handleInputChange}
                                onKeyDown={handleKeyDown}
                                aria-label="Search products"
                            />
                            {inputValue && (
                                <button
                                    type="button"
                                    className={styles.clearInputBtn}
                                    onClick={handleClearInput}
                                    aria-label="Clear search"
                                >
                                    <X size={17} strokeWidth={2.4} aria-hidden="true" />
                                </button>
                            )}
                            <button type="button" className={styles.searchBtn} onClick={handleSearch}>
                                <Search size={17} strokeWidth={2.6} aria-hidden="true" />
                                <span className={styles.searchBtnLabel}>Search</span>
                            </button>
                        </div>
                    </div>
                </header>

                <div className={styles.mainContent}>
                    <aside
                        id="search-filters"
                        className={`${styles.sidebar} ${filtersOpen ? styles.sidebarOpen : ''}`}
                        aria-label="Filters"
                    >
                        <div className={styles.sidebarHeader}>
                            <h2 className={styles.sidebarTitle}>
                                <SlidersHorizontal size={18} strokeWidth={2.3} aria-hidden="true" />
                                Filters
                            </h2>
                            {activeFilterTags.length > 0 && (
                                <button type="button" className={styles.clearBtn} onClick={clearAll}>
                                    Clear all
                                </button>
                            )}
                        </div>

                        <section className={styles.filterSection}>
                            <p className={styles.filterTitle}>
                                <LayoutGrid size={14} strokeWidth={2.4} aria-hidden="true" />
                                Category
                            </p>
                            <div className={styles.categoryList}>
                                {categoryOptions.map((option) => (
                                    <button
                                        key={option.key}
                                        type="button"
                                        className={`${styles.categoryBtn} ${category === option.key ? styles.activeCategory : ''}`}
                                        onClick={() => setCategory(option.key)}
                                        aria-pressed={category === option.key}
                                    >
                                        <span className={styles.categoryName}>{option.label}</span>
                                        <span className={styles.categoryCount}>{option.count}</span>
                                    </button>
                                ))}
                            </div>
                        </section>

                        <section className={styles.filterSection}>
                            <p className={styles.filterTitle}>
                                <IndianRupee size={14} strokeWidth={2.4} aria-hidden="true" />
                                Price range
                            </p>
                            <div className={styles.priceInputs}>
                                <div className={styles.priceField}>
                                    <span className={styles.priceCurrency} aria-hidden="true">₹</span>
                                    <input type="number" className={styles.priceInput} placeholder="Min" value={minPrice} min={0} onChange={(e) => setMinPrice(e.target.value)} aria-label="Minimum price" />
                                </div>
                                <span className={styles.priceSep} aria-hidden="true">–</span>
                                <div className={styles.priceField}>
                                    <span className={styles.priceCurrency} aria-hidden="true">₹</span>
                                    <input type="number" className={styles.priceInput} placeholder="Max" value={maxPrice} min={0} onChange={(e) => setMaxPrice(e.target.value)} aria-label="Maximum price" />
                                </div>
                            </div>
                        </section>

                        <section className={styles.filterSection}>
                            <p className={styles.filterTitle}>
                                <Star size={14} strokeWidth={2.4} aria-hidden="true" />
                                Minimum rating
                            </p>
                            <div className={styles.ratingOptions} role="radiogroup" aria-label="Minimum rating">
                                {RATING_OPTIONS.map((val) => (
                                    <label key={val} className={styles.ratingLabel}>
                                        <input type="radio" name="minRating" value={val} checked={minRating === val} onChange={() => setMinRating(val)} />
                                        {val === 0 ? (
                                            <span className={styles.ratingAny}>Any rating</span>
                                        ) : (
                                            <>
                                                <RatingStars value={val} />
                                                <span className={styles.ratingText}>{val} &amp; up</span>
                                            </>
                                        )}
                                    </label>
                                ))}
                            </div>
                        </section>
                    </aside>

                    <section aria-label="Search results">
                        <div className={styles.resultsHeader}>
                            <p className={styles.resultsCount} aria-live="polite">
                                {activeQuery
                                    ? <><strong>{results.length}</strong> result{results.length !== 1 ? 's' : ''} for &ldquo;{activeQuery}&rdquo;</>
                                    : <><strong>{results.length}</strong> product{results.length !== 1 ? 's' : ''}</>
                                }
                            </p>

                            <div className={styles.toolbar}>
                                <button
                                    type="button"
                                    className={styles.filterToggle}
                                    onClick={() => setFiltersOpen((open) => !open)}
                                    aria-expanded={filtersOpen}
                                    aria-controls="search-filters"
                                >
                                    <SlidersHorizontal size={16} strokeWidth={2.3} aria-hidden="true" />
                                    {filtersOpen ? 'Hide filters' : 'Show filters'}
                                    {activeFilterTags.length > 0 && (
                                        <span className={styles.filterBadge}>{activeFilterTags.length}</span>
                                    )}
                                </button>

                                <div className={styles.sortContainer}>
                                    <ArrowUpDown className={styles.sortIcon} size={16} strokeWidth={2.3} aria-hidden="true" />
                                    <select
                                        className={styles.sortSelect}
                                        value={sortBy}
                                        onChange={(e) => setSortBy(e.target.value as SortValue)}
                                        aria-label="Sort products"
                                    >
                                        {SORT_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </select>
                                    <ChevronDown className={styles.sortChevron} size={16} strokeWidth={2.3} aria-hidden="true" />
                                </div>
                            </div>
                        </div>

                        {activeFilterTags.length > 0 && (
                            <div className={styles.activeFilters} aria-label="Active filters">
                                {activeFilterTags.map((tag) => (
                                    <span key={tag.key} className={styles.filterTag}>
                                        {tag.label}
                                        <button
                                            type="button"
                                            className={styles.filterTagRemove}
                                            onClick={tag.remove}
                                            aria-label={`Remove filter: ${tag.label}`}
                                        >
                                            <X size={12} strokeWidth={3} aria-hidden="true" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}

                        <div className={styles.productGrid}>
                            {results.length > 0 ? (
                                results.map((product) => (
                                    <ProductCard key={product.product_id} product={product} onOpen={setSelectedProduct} />
                                ))
                            ) : (
                                <div className={styles.noResults}>
                                    <div className={styles.noResultsIcon} aria-hidden="true">
                                        <SearchX size={38} strokeWidth={1.8} />
                                    </div>
                                    <p className={styles.noResultsTitle}>No products found</p>
                                    <p className={styles.noResultsText}>Try adjusting your search term or filters.</p>
                                    <button type="button" className={styles.noResultsReset} onClick={clearAll}>
                                        <RotateCcw size={16} strokeWidth={2.4} aria-hidden="true" />
                                        Clear all filters
                                    </button>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </main>
            <ProductDetailModal
                product={selectedProduct}
                onClose={closeModal}
                relatedProducts={relatedProducts}
                onSelectProduct={setSelectedProduct}
            />
        </>
    );
}