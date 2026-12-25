// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Basket, BasketMember } from '@/types/basket';
import { useBasketsStore } from '@/store/useBasketsStore';
import BasketsModal from './BasketsModal';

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

vi.mock('@/store/useBasketStore', () => ({
    parsePrice: (value: string | number) => {
        const cleaned = String(value).replace(/[^0-9.]/g, '');
        return cleaned ? Number(cleaned) : 0;
    },
    useBasketStore: (selector: (s: { activeBasketId: string | null; setActiveBasket: () => void }) => unknown) =>
        selector({ activeBasketId: null, setActiveBasket: vi.fn() }),
}));

const me: BasketMember = { uid: 'u1', displayName: 'Rishabh Jain' };
const friend: BasketMember = { uid: 'u2', displayName: 'Navya Pandey' };

const soloBasket: Basket = {
    id: 'b-solo',
    name: 'Weekly groceries',
    kind: 'solo',
    status: 'open',
    ownerUid: 'u1',
    members: [me],
    items: [
        {
            product_id: 'veg-1',
            product_name: 'Desi Tomatoes',
            discounted_price: '₹60',
            actual_price: '₹80',
            quantity: 2,
            addedByUid: 'u1',
        },
    ],
    createdAt: 1,
    updatedAt: 1,
};

const sharedBasket: Basket = {
    id: 'b-shared',
    name: 'Flat 4B',
    kind: 'shared',
    status: 'locked',
    ownerUid: 'u1',
    members: [me, friend],
    items: [],
    inviteCode: 'ABC234',
    createdAt: 2,
    updatedAt: 2,
};

describe('BasketsModal', () => {

    let fetchBasketsMock: ReturnType<typeof vi.fn<(uid: string) => Promise<void>>>;

    beforeEach(() => {
        fetchBasketsMock = vi.fn<(uid: string) => Promise<void>>().mockResolvedValue(undefined);
        useBasketsStore.setState({
            baskets: [],
            error: null,
            isLoading: false,
            fetchBaskets: fetchBasketsMock,
        });
    });


    afterEach(() => {
        cleanup();
        document.body.style.overflow = '';
    });

    it('renders nothing when closed', () => {
        render(<BasketsModal isOpen={false} onClose={vi.fn()} currentUser={me} />);
        expect(within(document.body).queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('shows the empty state with a Browse Products link', async () => {
        const onClose = vi.fn();
        render(<BasketsModal isOpen onClose={onClose} currentUser={me} />);
        const view = within(document.body);

        await waitFor(() => expect(fetchBasketsMock).toHaveBeenCalledWith('u1'));
        expect(view.getByText('No baskets yet')).toBeInTheDocument();

        const link = view.getByRole('link', { name: /browse products/i });
        expect(link).toHaveAttribute('href', '/search');
        fireEvent.click(link);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('lists solo and shared baskets with links to their pages', () => {
        useBasketsStore.setState({ baskets: [soloBasket, sharedBasket] });
        const onClose = vi.fn();

        render(<BasketsModal isOpen onClose={onClose} currentUser={me} />);
        const view = within(document.body);

        expect(view.getByText('(2)')).toBeInTheDocument();
        expect(view.getByText('Locked')).toBeInTheDocument();

        const soloLink = view.getByRole('link', { name: 'Open Weekly groceries' });
        expect(soloLink).toHaveAttribute('href', '/baskets/b-solo');
        expect(view.getByRole('link', { name: 'Open Flat 4B' })).toHaveAttribute(
            'href',
            '/baskets/b-shared',
        );

        fireEvent.click(soloLink);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('filters by solo and shared', () => {
        useBasketsStore.setState({ baskets: [soloBasket, sharedBasket] });
        render(<BasketsModal isOpen onClose={vi.fn()} currentUser={me} />);
        const view = within(document.body);

        fireEvent.click(view.getByRole('button', { name: 'Shared' }));
        expect(view.queryByText('Weekly groceries')).not.toBeInTheDocument();
        expect(view.getByText('Flat 4B')).toBeInTheDocument();

        fireEvent.click(view.getByRole('button', { name: 'Solo' }));
        expect(view.getByText('Weekly groceries')).toBeInTheDocument();
        expect(view.queryByText('Flat 4B')).not.toBeInTheDocument();
    });

    it('creates a shared basket for the signed-in user', async () => {
        const createBasket = vi.fn(async () => undefined);
        useBasketsStore.setState({ createBasket });

        render(<BasketsModal isOpen onClose={vi.fn()} currentUser={me} />);
        const view = within(document.body);

        fireEvent.click(view.getByRole('button', { name: /new basket/i }));

        const create = view.getByRole('button', { name: 'Create basket' });
        expect(create).toBeDisabled();

        fireEvent.change(view.getByLabelText('Basket name'), { target: { value: 'Trip snacks' } });
        const form = within(document.body.querySelector('form') as HTMLElement);
        fireEvent.click(form.getByRole('button', { name: 'Shared' }));
        fireEvent.click(create);

        await waitFor(() => {
            expect(createBasket).toHaveBeenCalledWith({ name: 'Trip snacks', kind: 'shared' }, me);
        });
    });

    it('opens the join form and submits a normalized invite code', async () => {
        const joinBasketByCode = vi.fn(async () => sharedBasket);
        useBasketsStore.setState({ joinBasketByCode });

        render(<BasketsModal isOpen onClose={vi.fn()} currentUser={me} />);
        const view = within(document.body);

        fireEvent.click(view.getByRole('button', { name: /confirm join/i }));
        const joinForm = within(document.body.querySelector('form') as HTMLElement);
        const joinSubmit = joinForm.getByRole('button', { name: 'Join basket' });
        expect(joinSubmit).toBeDisabled();


        fireEvent.change(view.getByLabelText('Invite code'), { target: { value: 'abc234' } });
        fireEvent.click(joinSubmit);

        await waitFor(() => {
            expect(joinBasketByCode).toHaveBeenCalledWith('ABC234', me);
        });
    });

    it('disables creating or joining a basket when signed out', () => {
        render(<BasketsModal isOpen onClose={vi.fn()} currentUser={null} />);
        const view = within(document.body);

        fireEvent.click(view.getByRole('button', { name: /new basket/i }));
        fireEvent.change(view.getByLabelText('Basket name'), { target: { value: 'Anything' } });
        expect(view.getByRole('button', { name: 'Create basket' })).toBeDisabled();
        expect(view.getByText('Sign in to create a basket.')).toBeInTheDocument();

        fireEvent.click(view.getByRole('button', { name: /confirm join/i }));
        fireEvent.change(view.getByLabelText('Invite code'), { target: { value: 'ABC234' } });
        const joinForm = within(document.body.querySelector('form') as HTMLElement);
        expect(joinForm.getByRole('button', { name: 'Join basket' })).toBeDisabled();
        expect(view.getByText('Sign in to join a basket.')).toBeInTheDocument();

        expect(view.getByText('Sign in to join a basket.')).toBeInTheDocument();
    });

    it('locks scroll, closes on Escape or the close button, and restores scroll', () => {
        const onClose = vi.fn();
        const { unmount } = render(<BasketsModal isOpen onClose={onClose} currentUser={me} />);
        const view = within(document.body);

        expect(document.body.style.overflow).toBe('hidden');

        fireEvent.click(view.getByRole('button', { name: 'Close baskets' }));
        expect(onClose).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(2);

        unmount();
        expect(document.body.style.overflow).toBe('');
    });
});
