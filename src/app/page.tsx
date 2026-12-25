import type { Metadata } from 'next';
import HomeClient from './HomeClient';

export const metadata: Metadata = {
  title: 'CrewBasket - Fresh Groceries & Quick Commerce',
  description: 'Browse fresh vegetables, fruits, and daily products delivered in minutes.',
  openGraph: {
    title: 'CrewBasket - Fresh Groceries & Quick Commerce',
    type: 'website',
    images: '', // To be filled later
    description: 'Browse fresh vegetables, fruits, and daily products delivered in minutes.',
    siteName: 'CrewBasket'
  }, 
};
export default function Page() {
  return <HomeClient />;
}