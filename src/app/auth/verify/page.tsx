// app/auth/verify-email/page.tsx
import type { Metadata } from 'next';
import VerifyEmailForm from './VerifyEmailForm';

export const metadata: Metadata = {
    title: 'Verify Email - MrVeggies',
    description: 'Enter the 6-digit code we emailed you to verify your MrVeggies account',
    robots: { index: false },
};

interface VerifyEmailPageProps {
    // searchParams is async in Next.js 15+
    searchParams: Promise<{ email?: string | string[] }>;
}

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
    const { email } = await searchParams;
    const rawEmail = Array.isArray(email) ? email[0] : email;

    return <VerifyEmailForm email={rawEmail?.trim().toLowerCase() ?? ''} />;
}