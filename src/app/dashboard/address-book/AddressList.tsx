'use client';

import React from 'react';
import { MapPin, Plus } from 'lucide-react';
import styles from './AddressBook.module.css';
import AddressCard from './AddressCard';
import type { Address } from '@/types/address';

interface AddressListProps {
    addresses: Address[];
    onAdd: () => void;
    onEdit: (address: Address) => void;
    onDelete: (id: string) => void;
    onMakeDefault: (id: string) => void;
}

const AddressList: React.FC<AddressListProps> = ({ addresses, onAdd, onEdit, onDelete, onMakeDefault }) => {
    if (addresses.length === 0) {
        return (
            <div className={styles.emptyState}>
                <span className={styles.emptyIcon} aria-hidden="true">
                    <MapPin size={34} strokeWidth={1.8} />
                </span>
                <h2>No saved addresses yet</h2>
                <p>Add your home or work address so checkout takes one tap.</p>
                <button type="button" className={styles.addBtn} onClick={onAdd}>
                    <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                    Add New Address
                </button>
            </div>
        );
    }

    return (
        <div className={styles.addressList}>
            {addresses.map((address) => (
                <AddressCard
                    key={address.id}
                    address={address}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onMakeDefault={onMakeDefault}
                />
            ))}
        </div>
    );
};

export default AddressList;