'use client';

import { Apple, Carrot, Clock, Leaf, Milk, ShoppingBasket } from 'lucide-react';
import styles from './LoadingSpinner.module.css';

const ORBIT_ITEMS = [
    { Icon: Apple, angle: 0, tone: styles.toneRed },
    { Icon: Carrot, angle: 90, tone: styles.toneOrange },
    { Icon: Leaf, angle: 180, tone: styles.toneGreen },
    { Icon: Milk, angle: 270, tone: styles.toneBlue },
];

const LoadingSpinner = () => {
    return (
        <div className={styles.spinnerContainer} role="status" aria-live="polite">
            <div className={styles.glow} aria-hidden="true" />

            <div className={styles.spinnerWrapper} aria-hidden="true">
                {/* Pulsing rings */}
                <span className={styles.pulse} />
                <span className={`${styles.pulse} ${styles.pulseDelayed}`} />

                {/* Track + spinning arc */}
                <div className={styles.track} />
                <div className={styles.spinner} />

                {/* Orbiting produce */}
                <div className={styles.orbit}>
                    {ORBIT_ITEMS.map(({ Icon, angle, tone }) => (
                        <div
                            key={angle}
                            className={styles.chip}
                            style={{ ['--angle' as string]: `${angle}deg` }}
                        >
                            <div className={`${styles.chipInner} ${tone}`}>
                                <Icon size={18} strokeWidth={2.2} />
                            </div>
                        </div>
                    ))}
                </div>

                {/* Center brand badge */}
                <div className={styles.brandBadge}>
                    <ShoppingBasket size={40} strokeWidth={2} className={styles.brandIcon} />
                </div>
            </div>

            <div className={styles.textGroup}>
                <h2 className={styles.text}>
                    Fresh groceries <span className={styles.highlight}>on the way</span>
                    <span className={styles.dots} aria-hidden="true">
                        <span>.</span>
                        <span>.</span>
                        <span>.</span>
                    </span>
                </h2>

                <p className={styles.subtext}>
                    <Clock size={14} strokeWidth={2.2} />
                    Usually takes 10 seconds or less
                </p>
            </div>

            <div className={styles.progress} aria-hidden="true">
                <div className={styles.progressBar} />
            </div>
        </div>
    );
};

export default LoadingSpinner;