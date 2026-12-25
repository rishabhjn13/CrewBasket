'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Flame, Info } from 'lucide-react';
import type { ProductSchema } from '@/types/product';
import ProductCard from '@/components/product/ProductCard';
import styles from './TopProducts.module.css';

export type ProductsStatus = 'loading' | 'ready' | 'error';

interface TopProductsProps {
    products: ProductSchema[];
    status: ProductsStatus;
    onOpen: (product: ProductSchema) => void;
    /** How many skeleton cards to show while loading. */
    skeletonCount?: number;
}

const TopProducts: React.FC<TopProductsProps> = ({
    products,
    status,
    onOpen,
    skeletonCount = 5,
}) => {
    if (status === 'ready' && products.length === 0) return null;

    return (
        <section className={styles.section} aria-labelledby="top-products-title">
            <div className={styles.inner}>
                <div className={styles.header}>
                    <div>
                        <span className={styles.tag}>
                            <Flame size={14} strokeWidth={2.4} aria-hidden="true" />
                            Top picks
                        </span>
                        <h2 id="top-products-title" className={styles.title}>
                            Most loved right now
                        </h2>
                        <p className={styles.sub}>Highest rated by shoppers, based on ratings and reviews.</p>
                    </div>

                    <Link href="/search" className={styles.viewAll}>
                        View all
                        <ArrowRight size={16} strokeWidth={2.4} aria-hidden="true" />
                    </Link>
                </div>

                {status === 'loading' && (
                    <div className={styles.grid} role="status" aria-label="Loading top products">
                        {Array.from({ length: skeletonCount }, (_, i) => (
                            <div key={i} className={styles.skeleton} aria-hidden="true" />
                        ))}
                    </div>
                )}

                {status === 'error' && (
                    <div className={styles.message} role="alert">
                        <Info size={20} strokeWidth={2.2} aria-hidden="true" />
                        We couldn&apos;t load products right now. Please refresh to try again.
                    </div>
                )}

                {status === 'ready' && (
                    <div className={styles.grid}>
                        {products.map((product) => (
                            <ProductCard key={product.product_id} product={product} onOpen={onOpen} />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
};

export default TopProducts;