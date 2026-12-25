'use client';

import React from 'react';
import styles from './CheckoutPage.module.css';

export type CheckoutStep = 1 | 2 | 3 | 4;

const STEPS = ['Delivery', 'Review', 'Payment', 'Confirmation'] as const;

interface CheckoutStepperProps {
    current: CheckoutStep;
    onGo: (step: CheckoutStep) => void;
}

export const CheckoutStepper: React.FC<CheckoutStepperProps> = ({
    current,
    onGo,
}) => (
    <ol className={styles.stepper} aria-label="Checkout progress">
        {STEPS.map((label, i) => {
            const n = (i + 1) as CheckoutStep;
            const done = n < current;
            const active = n === current;
            const cls = `${styles.stepItem} ${done ? styles.stepDone : ''} ${active ? styles.stepCurrent : ''}`;

            const inner = (
                <>
                    <span className={styles.stepDot}>
                        {done ? (
                            <svg
                                width={12}
                                height={12}
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M5 12.5l4.5 4.5L19 7.5" />
                            </svg>
                        ) : (
                            n
                        )}
                    </span>
                    <span className={styles.stepLabel}>{label}</span>
                </>
            );

            return (
                <li
                    key={label}
                    className={cls}
                    aria-current={active ? 'step' : undefined}
                >
                    {done && current !== 4 ? (
                        <button
                            className={styles.stepBtn}
                            onClick={() => onGo(n)}
                            type="button"
                        >
                            {inner}
                        </button>
                    ) : (
                        <span className={styles.stepBtn}>{inner}</span>
                    )}
                </li>
            );
        })}
    </ol>
);