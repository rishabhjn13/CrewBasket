'use client';

import React, { useState } from 'react';
import styles from './EditProfile.module.css';
import {
    DEFAULT_COUNTRY,
    OTHER_DIAL,
    PHONE_COUNTRIES,
    digitsOnly,
    findCountry,
    formatPhone,
    joinPhone,
    normalizeNational,
    splitPhone,
} from '@/lib/configs/profile';

interface PhoneFieldProps {
    label: string;
    /** Full number such as "+919876543210", or '' when empty. */
    value: string;
    /** Called with the full number (country code included), or '' when no digits are left. */
    onChange: (value: string) => void;
    /** Called when focus leaves the whole field (country code and number). */
    onBlur?: () => void;
    error?: string;
    id?: string;
}

const MAX_INTERNATIONAL_DIGITS = 15;

/**
 * Country code dropdown + number input. The user never types the country code,
 * so the saved value always carries one. `value` only seeds the field, it is not
 * watched afterwards (like the other inputs in this form).
 */
const PhoneField = ({ label, value, onChange, onBlur, error, id = 'phoneNumber' }: PhoneFieldProps) => {
    const [{ dial, national }, setParts] = useState(() => splitPhone(value));

    const isOther = dial === OTHER_DIAL;
    const country = findCountry(dial);
    const errorId = `${id}-error`;
    const hintId = `${id}-hint`;

    const update = (nextDial: string, nextNational: string) => {
        setParts({ dial: nextDial, national: nextNational });
        onChange(joinPhone(nextDial, nextNational));
    };

    const handleDialChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const nextDial = e.target.value;
        if (nextDial === dial) return;

        if (nextDial === OTHER_DIAL) {
            // Keep what was typed, now as a full international number the user can edit
            update(OTHER_DIAL, digitsOnly(joinPhone(dial, national)));
        } else if (isOther) {
            update(nextDial, '');
        } else {
            update(nextDial, normalizeNational(nextDial, national));
        }
    };

    const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;

        if (isOther) {
            update(OTHER_DIAL, digitsOnly(raw).slice(0, MAX_INTERNATIONAL_DIGITS));
            return;
        }

        // A full international number was pasted: pick the country from it
        if (raw.trim().startsWith('+')) {
            const parsed = splitPhone(raw);
            update(parsed.dial, parsed.national);
            return;
        }

        update(dial, normalizeNational(dial, digitsOnly(raw)));
    };

    const handleGroupBlur = (e: React.FocusEvent<HTMLDivElement>) => {
        // Moving between the dropdown and the number is not leaving the field
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onBlur?.();
    };

    const stored = joinPhone(dial, national);
    const describedBy = error ? errorId : hintId;

    return (
        <div className={styles.formGroup}>
            <label htmlFor={id}>{label}</label>

            <div className={styles.phoneRow} onBlur={handleGroupBlur}>
                <select
                    id={`${id}-country`}
                    className={styles.phonePrefix}
                    aria-label="Country code"
                    value={dial}
                    onChange={handleDialChange}
                    aria-invalid={Boolean(error)}
                >
                    {PHONE_COUNTRIES.map((option) => (
                        <option key={option.iso} value={option.dial}>
                            {option.dial} {option.name}
                        </option>
                    ))}
                    <option value={OTHER_DIAL}>Other country</option>
                </select>

                <input
                    id={id}
                    name={id}
                    type="tel"
                    inputMode="numeric"
                    autoComplete={isOther ? 'tel' : 'tel-national'}
                    placeholder={isOther ? '+49 151 23456789' : (country ?? DEFAULT_COUNTRY).example}
                    value={isOther ? (national ? `+${national}` : '') : national}
                    onChange={handleNumberChange}
                    aria-invalid={Boolean(error)}
                    aria-describedby={describedBy}
                />
            </div>

            {error ? (
                <p className={styles.fieldError} id={errorId} role="alert">{error}</p>
            ) : (
                <p className={styles.fieldHint} id={hintId}>
                    {stored
                        ? <>Will be saved as <strong>{formatPhone(stored)}</strong></>
                        : isOther
                            ? 'Enter the full number, starting with the country code.'
                            : 'Choose your country code, then type the number without it.'}
                </p>
            )}
        </div>
    );
};

export default PhoneField;