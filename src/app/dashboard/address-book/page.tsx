// app/dashboard/address-book/page.tsx
import type { Metadata } from 'next';
import AddressBookContent from './AddressBookContent';

export const metadata: Metadata = {
    title: 'Address Book - CrewBasket',
    description: 'Manage your saved delivery addresses on CrewBasket',
};

export default function AddressBookPage() {
    return <AddressBookContent />;
}