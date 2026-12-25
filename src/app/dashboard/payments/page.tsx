// app/dashboard/payments/page.tsx
import type { Metadata } from 'next';
import PaymentConfigContent from './PaymentConfigContent';

export const metadata: Metadata = {
    title: 'Payment Methods - CrewBasket',
    description: 'Add or remove your saved cards and manage payment preferences on CrewBasket',
};

export default function PaymentsPage() {
    return <PaymentConfigContent />;
}