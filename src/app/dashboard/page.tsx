import type { Metadata } from 'next';
import DashboardContent from './DashboardContent';

export const metadata: Metadata = {
    title: 'Dashboard - CrewBasket',
    description: 'Manage your CrewBasket account, orders, addresses and payments',
};

export default function DashboardPage() {
    return <DashboardContent />;
}