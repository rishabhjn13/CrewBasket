import type { Metadata } from 'next';
import type { BasketDetailPageProps } from '@/types/basket';
import BasketDetailClient from './BasketDetailClient';

export const metadata: Metadata = {
    title: 'Basket',
    description: 'View and manage the items in your basket.',
};

export default async function BasketDetailPage({ params }: BasketDetailPageProps) {
    const { basketId } = await params;

    return <BasketDetailClient basketId={basketId} />;
}