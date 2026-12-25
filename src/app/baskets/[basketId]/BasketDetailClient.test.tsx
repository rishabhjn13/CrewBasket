// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Basket, BasketMember } from '@/types/basket';
import { useBasketsStore } from '@/store/useBasketsStore';
import BasketDetailClient from './BasketDetailClient';

const mockPush = vi.fn();
const mockInitializeBasket = vi.fn();

const mockBasketStoreState = {
    activeBasketId: null as string | null,
    initializeBasket: mockInitializeBasket,
};

vi.mock('next/link', () => ({
    default: ({
        children,
        href,
        ...rest
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: mockPush }),
}));

vi.mock('@/store/useAuthStore', () => ({
    useAuthStore: (selector: (state: { user: null }) => unknown) =>
        selector({ user: null }),
}));

vi.mock('@/store/useBasketStore', () => {
    const useBasketStore = Object.assign(
        (selector: (state: typeof mockBasketStoreState) => unknown) =>
            selector(mockBasketStoreState),
        {
            getState: () => mockBasketStoreState,
            setState: (
                partial:
                    | Partial<typeof mockBasketStoreState>
                    | ((state: typeof mockBasketStoreState) => Partial<typeof mockBasketStoreState>),
            ) => {
                const next =
                    typeof partial === 'function'
                        ? partial(mockBasketStoreState)
                        : partial;
                Object.assign(mockBasketStoreState, next);
            },
        },
    );

    return {
        parsePrice: (value: string | number) => {
            const cleaned = String(value).replace(/[^0-9.]/g, '');
            return cleaned ? Number(cleaned) : 0;
        },
        useBasketStore,
    };
});

const me: BasketMember = { uid: 'u1', displayName: 'Rishabh Jain' };
const friend: BasketMember = { uid: 'u2', displayName: 'Navya Pandey' };

const makeBasket = (overrides: Partial<Basket> = {}): Basket => ({
    id: 'b1',
    name: 'Flat 4B',
    kind: 'shared',
    status: 'open',
    ownerUid: 'u1',
    members: [me, friend],
    inviteCode: 'ABC234',
    items: [
        {
            product_id: 'veg-1',
            product_name: 'Desi Tomatoes',
            discounted_price: '₹60',
            actual_price: '₹80',
            img_link: 'https://example.com/tomatoes.jpg',
            quantity: 2,
            addedByUid: 'u2',
        },
    ],
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
});

const seed = (basket: Basket) => useBasketsStore.setState({ baskets: [basket] });

describe('BasketDetailClient', () => {
    beforeEach(() => {
        useBasketsStore.setState({ baskets: [] });
        mockBasketStoreState.activeBasketId = null;
        mockInitializeBasket.mockReset();
        mockPush.mockClear();
    });

    afterEach(() => {
        cleanup();
    });

    it('shows a not-found state for an unknown basket id', () => {
        render(<BasketDetailClient basketId="missing" />);

        expect(screen.getByText('Basket not found')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/');
    });

    it('renders the shared basket with items, who added them, members and invite code', () => {
        seed(makeBasket());
        render(<BasketDetailClient basketId="b1" />);

        expect(screen.getByRole('heading', { level: 1, name: 'Flat 4B' })).toBeInTheDocument();
        expect(screen.getByText('Shared basket')).toBeInTheDocument();
        expect(screen.getByText('Desi Tomatoes')).toBeInTheDocument();
        expect(screen.getByText('Added by Navya Pandey')).toBeInTheDocument();
        expect(screen.getByText('Members (2)')).toBeInTheDocument();
        expect(screen.getByText('Host')).toBeInTheDocument();
        expect(screen.getByText('ABC234')).toBeInTheDocument();
    });

    it('hides member and invite details for a solo basket', () => {
        seed(makeBasket({ kind: 'solo', members: [me], inviteCode: undefined }));
        render(<BasketDetailClient basketId="b1" />);

        expect(screen.getByText('Solo basket')).toBeInTheDocument();
        expect(screen.getByText('Owner')).toBeInTheDocument();
        expect(screen.queryByText('Invite code')).not.toBeInTheDocument();
        expect(screen.queryByText(/Added by/)).not.toBeInTheDocument();
    });

    it('falls back to an icon when the product image fails to load', () => {
        seed(makeBasket());
        render(<BasketDetailClient basketId="b1" />);

        const img = screen.getByRole('img', { name: 'Desi Tomatoes' });
        expect(img).toHaveAttribute('src', 'https://example.com/tomatoes.jpg');

        fireEvent.error(img);
        expect(screen.queryByRole('img', { name: 'Desi Tomatoes' })).not.toBeInTheDocument();
    });

    it('shows the delivery fee and free-delivery hint below ₹499', () => {
        seed(makeBasket());
        render(<BasketDetailClient basketId="b1" />);

        expect(screen.getByText('₹120.00')).toBeInTheDocument();
        expect(screen.getByText('₹29')).toBeInTheDocument();
        expect(screen.getByText('₹149.00')).toBeInTheDocument();
        expect(screen.getByText('Add ₹379 more for free delivery')).toBeInTheDocument();
    });

    it('shows FREE delivery at ₹499 or above', () => {
        const basket = makeBasket();
        basket.items[0] = { ...basket.items[0], discounted_price: '₹499', quantity: 1 };
        seed(basket);
        render(<BasketDetailClient basketId="b1" />);

        expect(screen.getByText('FREE')).toBeInTheDocument();
        expect(screen.queryByText(/more for free delivery/i)).not.toBeInTheDocument();
    });

    it('updates quantity and removes items in the store', () => {
        seed(makeBasket());
        render(<BasketDetailClient basketId="b1" />);

        fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
        expect(useBasketsStore.getState().baskets[0].items[0].quantity).toBe(3);

        fireEvent.click(screen.getByRole('button', { name: 'Remove Desi Tomatoes' }));
        expect(useBasketsStore.getState().baskets[0].items).toHaveLength(0);
        expect(screen.getByText('This basket is empty')).toBeInTheDocument();
    });

    it('disables the decrease button at quantity 1', () => {
        const basket = makeBasket();
        basket.items[0] = { ...basket.items[0], quantity: 1 };
        seed(basket);
        render(<BasketDetailClient basketId="b1" />);

        expect(screen.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled();
    });

    it('goes to checkout for this basket', () => {
        seed(makeBasket());
        render(<BasketDetailClient basketId="b1" />);

        fireEvent.click(screen.getByRole('button', { name: /proceed to checkout/i }));
        expect(mockPush).toHaveBeenCalledWith('/checkout?basket=b1');
    });

    it('disables edits and checkout once the basket is ordered', () => {
        seed(makeBasket({ status: 'ordered' }));
        render(<BasketDetailClient basketId="b1" />);

        expect(screen.getByText(/order placed/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Remove Desi Tomatoes' })).toBeDisabled();
        expect(screen.getByRole('button', { name: /proceed to checkout/i })).toBeDisabled();
    });

    it('disables checkout when the basket is empty', () => {
        seed(makeBasket({ items: [] }));
        render(<BasketDetailClient basketId="b1" />);

        expect(screen.getByRole('button', { name: /proceed to checkout/i })).toBeDisabled();
    });

    it('copies the invite code', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });

        seed(makeBasket());
        render(<BasketDetailClient basketId="b1" />);

        fireEvent.click(screen.getByRole('button', { name: 'Copy invite code' }));

        expect(writeText).toHaveBeenCalledWith('ABC234');
        await waitFor(() => expect(screen.getByText('Copied')).toBeInTheDocument());
    });
});
