'use client';

import Link from 'next/link';
import { ArrowLeft, Plus } from 'lucide-react';
import styles from './AddressBook.module.css';
import Navbar from '@/components/layout/Navbar';
import AddressFormModal from '@/components/ui/AddressFormModal';
import AddressList from './AddressList';
import { useAddressBook } from './useAddressBook';
import { useHasMounted } from '@/hooks/useHasMounted';

const AddressBookContent = () => {
    const mounted = useHasMounted(); // the store rehydrates from localStorage on the client
    const book = useAddressBook();
    const count = book.addresses.length;

    return (
        <>
            <Navbar />

            {/* The modal prefills from initialValues (edit) or starts clean (add) each time it opens */}
            <AddressFormModal
                isOpen={book.modalOpen}
                initialValues={book.editing}
                onClose={book.closeModal}
                onSave={book.save}
            />

            <div className={styles.page}>
                <div className={styles.container}>
                    <Link href="/dashboard" className={styles.backLink}>
                        <ArrowLeft size={18} strokeWidth={2.4} aria-hidden="true" />
                        Back to dashboard
                    </Link>

                    <div className={styles.header}>
                        <div className={styles.headerText}>
                            <h1>
                                Address Book
                                {mounted && count > 0 && (
                                    <span className={styles.count} aria-label={`${count} saved addresses`}>
                                        {count}
                                    </span>
                                )}
                            </h1>
                            <p>Manage where your orders get delivered.</p>
                        </div>

                        <button type="button" className={styles.addBtn} onClick={book.openAdd}>
                            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                            Add New Address
                        </button>
                    </div>

                    {mounted && (
                        <AddressList
                            addresses={book.addresses}
                            onAdd={book.openAdd}
                            onEdit={book.openEdit}
                            onDelete={book.remove}
                            onMakeDefault={book.makeDefault}
                        />
                    )}
                </div>
            </div>
        </>
    );
};

export default AddressBookContent;