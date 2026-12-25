// app/dashboard/orders/page.tsx
import type { Metadata } from 'next';
import TrackOrdersContent from './TrackOrdersContent';

export const metadata: Metadata = {
    title: 'Track Orders - CrewBasket',
    description: 'View status, tracking info and history for all your CrewBasket orders',
};

export default function OrdersPage() {
    return <TrackOrdersContent />;
}