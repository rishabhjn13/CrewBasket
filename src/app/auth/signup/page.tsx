import type { Metadata } from 'next';
import SignupForm from './SignupForm';

export const metadata: Metadata = {
    title: 'Sign Up - CrewBasket',
    description: 'Create a new CrewBasket account',
};

export default function SignupPage() {
    return <SignupForm />;
}