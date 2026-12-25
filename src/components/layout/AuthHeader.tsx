'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogIn, ShieldCheck, ShoppingBasket, UserPlus } from 'lucide-react';
import styles from './AuthHeader.module.css';

type AuthHeaderProps = {
    /** Optional override. If omitted, it's inferred from the current route. */
    variant?: 'login' | 'register';
};

export default function AuthHeader({ variant }: AuthHeaderProps) {
    const pathname = usePathname();
    const isLogin = variant ? variant === 'login' : !pathname?.startsWith('/auth/signup');
    const ActionIcon = isLogin ? UserPlus : LogIn;

    return (
        <header className={styles.header}>
            <div className={styles.shell}>
                <nav className={styles.bar} aria-label="Authentication">
                    <Link href="/" className={styles.logo} aria-label="CrewBasket home">
                        <span className={styles.logoMark}>
                            <ShoppingBasket size={19} strokeWidth={2.4} />
                        </span>
                        <span className={styles.logoText}>
                            CrewBasket<span className={styles.logoDot}>.</span>
                        </span>
                    </Link>

                    <div className={styles.spacer} />

                    <span className={styles.secure}>
                        <ShieldCheck size={15} strokeWidth={2.4} />
                        {isLogin ? 'Secure sign in' : 'Secure sign up'}
                    </span>

                    <p className={styles.prompt}>
                        <span className={styles.promptText}>
                            {isLogin ? "Don't have an account? " : 'Already have an account? '}
                        </span>
                        <Link
                            href={isLogin ? '/auth/signup' : '/auth/login'}
                            className={styles.action}
                        >
                            <ActionIcon size={16} strokeWidth={2.4} />
                            {isLogin ? 'Sign Up' : 'Log In'}
                        </Link>
                    </p>
                </nav>
            </div>
        </header>
    );
}