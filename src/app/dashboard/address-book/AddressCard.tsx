'use client';

import React, { useState } from 'react';
import { Briefcase, Check, Home, MapPin, Pencil, Phone, Trash2, type LucideIcon } from 'lucide-react';
import styles from './AddressBook.module.css';
import { formatAddressLines } from '@/lib/formatAddress';
import type { Address } from '@/types/address';

interface AddressCardProps {
    address: Address;
    onEdit: (address: Address) => void;
    onDelete: (id: string) => void;
    onMakeDefault: (id: string) => void;
}

const TYPE_ICONS: Record<string, LucideIcon> = {
    home: Home,
    work: Briefcase,
    office: Briefcase,
};

const AddressCard: React.FC<AddressCardProps> = ({ address, onEdit, onDelete, onMakeDefault }) => {
    const [confirming, setConfirming] = useState(false);
    const lines = formatAddressLines(address);
    const TypeIcon = TYPE_ICONS[String(address.type).toLowerCase()] ?? MapPin;

    return (
        <article className={`${styles.addressCard} ${address.isDefault ? styles.addressCardDefault : ''}`}>
            <div className={styles.addressHeader}>
                <span className={styles.typeIcon} aria-hidden="true">
                    <TypeIcon size={20} strokeWidth={2.1} />
                </span>
                <span className={styles.addressType}>{address.type}</span>
                {address.isDefault && (
                    <span className={styles.defaultBadge}>
                        <Check size={12} strokeWidth={3} aria-hidden="true" />
                        Default
                    </span>
                )}
            </div>

            <h3>{address.name}</h3>
            <p className={styles.phone}>
                <Phone size={14} strokeWidth={2.2} aria-hidden="true" />
                {address.phone}
            </p>
            <p className={styles.fullAddress}>
                {lines.map((line, i) => (
                    <React.Fragment key={i}>
                        {i > 0 && <br />}
                        {line}
                    </React.Fragment>
                ))}
                {address.landmark && <><br /><span className={styles.landmark}>Near: {address.landmark}</span></>}
            </p>

            {confirming ? (
                <div className={styles.confirmRow} role="alert">
                    <span className={styles.confirmText}>Delete this address?</span>
                    <button type="button" className={styles.confirmDeleteBtn} onClick={() => onDelete(address.id)}>
                        Yes, delete
                    </button>
                    <button type="button" className={styles.editBtn} onClick={() => setConfirming(false)}>
                        Cancel
                    </button>
                </div>
            ) : (
                <div className={styles.actions}>
                    <button type="button" className={styles.editBtn} onClick={() => onEdit(address)}>
                        <Pencil size={14} strokeWidth={2.3} aria-hidden="true" />
                        Edit
                    </button>
                    <button type="button" className={styles.deleteBtn} onClick={() => setConfirming(true)}>
                        <Trash2 size={14} strokeWidth={2.3} aria-hidden="true" />
                        Delete
                    </button>
                    {!address.isDefault && (
                        <button type="button" className={styles.makeDefaultBtn} onClick={() => onMakeDefault(address.id)}>
                            Make default
                        </button>
                    )}
                </div>
            )}
        </article>
    );
};

export default AddressCard;