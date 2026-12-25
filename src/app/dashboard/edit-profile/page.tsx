import type { Metadata } from 'next';
import EditProfileForm from './EditProfileForm';

export const metadata: Metadata = {
    title: 'Edit Profile - CrewBasket',
    description: 'Update your personal information on your CrewBasket account',
};

export default function EditProfilePage() {
    return <EditProfileForm />;
}