'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Toaster } from 'react-hot-toast';
import type { ProductSchema } from '@/types/product';
import { getRating, parseNumber } from '@/utils/helpers';
import ProductDetailModal from '@/components/product/ProductDetailModal';
import { fetchAllProducts } from '@/services/aws/products-client';
import Hero from '@/components/Hero';
import CategoryStrip, { type Category } from '@/components/Category';
import TopProducts, { type ProductsStatus } from '@/components/TopProducts';
import Navbar from '@/components/layout/Navbar';
import { useBasketsStore } from '@/store/useBasketsStore';
import { useBasketStore } from '@/store/useBasketStore';
import { useAuthStore } from '@/store/useAuthStore';

const TOP_COUNT = 5;

/** Rating weighted by review volume, so a 5.0 with one review doesn't beat a 4.7 with thousands. */
const scoreProduct = (p: ProductSchema) => {
    const count = parseNumber(p.rating_count);
    return getRating(p) * Math.log10((Number.isNaN(count) ? 0 : count) + 1);
};

const HomeContent = () => {
    const router = useRouter();
    const [products, setProducts] = useState<ProductSchema[]>([]);
    const [status, setStatus] = useState<ProductsStatus>('loading');
    const [selected, setSelected] = useState<ProductSchema | null>(null);

    const uid = useAuthStore((s) => s.user?.uid);
    const authLoading = useAuthStore((s) => s.loading);
    const fetchBaskets = useBasketsStore((s) => s.fetchBaskets);
    const setBaskets = useBasketsStore((s) => s.setBaskets);
    const clearBasket = useBasketStore((s) => s.clearBasket);

    useEffect(() => {
        if (authLoading) return;

        if (!uid) {
            setBaskets([]);
            clearBasket();
            return;
        }

        let cancelled = false;

        fetchAllProducts()
            .then((data) => {
                if (cancelled) return;
                setProducts(data);
                setStatus('ready');
            })
            .catch((err) => {
                console.error('Failed to load products', err);
                if (!cancelled) setStatus('error');
            });

        void fetchBaskets(uid).catch((err) => {
            if (!cancelled) {
                console.error("Failed to hydrate user baskets:", err);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [authLoading, clearBasket, fetchBaskets, setBaskets, uid]);

    const topProducts = useMemo(() => {
        const seen = new Set<string>();

        return products
            .filter((p) => {
                if (!p.img_link || seen.has(p.product_id)) return false;
                seen.add(p.product_id);
                return true;
            })
            .sort((a, b) => scoreProduct(b) - scoreProduct(a))
            .slice(0, TOP_COUNT);
    }, [products]);

    const handleSelectCategory = (category: Category) => {
        router.push(`/search?q=${encodeURIComponent(category.name)}`);
    };

    return (
        <>
            <Navbar />
            <Hero products={products} />
            <CategoryStrip variant="compact" onSelect={handleSelectCategory} />
            <TopProducts products={topProducts} status={status} onOpen={setSelected} />

            <ProductDetailModal product={selected} onClose={() => setSelected(null)} />
            <Toaster />
        </>
    );
};

export default HomeContent;