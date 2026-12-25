 # CrewBasket

A full-stack quick-commerce and collaborative shopping platform built with **Next.js (App Router)**, **Zustand**, and **Amazon DynamoDB**. Shop solo or create shared baskets, invite friends with a code, manage roles, and check out seamlessly.

---

## Features

* **Solo & Shared Baskets**: Create personal baskets or shared crew baskets with unique invite codes.
* **Join via Invite Code**: Join existing shared baskets directly from the baskets modal using a shareable code.
* **Role-Based Access Control**: Maintain permissions across `owner`, `member`, and `viewer` roles on both API routes and UI.
* **State Management**: Powered by Zustand (`useBasketStore` & `useBasketsStore`) with optimistic updates and automatic rollback on failure.
* **Product Catalog**: Searchable catalog seeded from Kaggle datasets with pricing, discounts, and product imagery.
* **Responsive UI**: Mobile-first layout built with Tailwind CSS and scoped CSS Modules.

---

## Technologies Used

| Category | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | **Next.js (App Router)** | Server-rendered pages, routing, and backend Route Handlers (`GET`, `POST`, `PATCH`, `DELETE`) |
| **Language & UI** | **React & TypeScript** | Component-driven UI and strict typing across stores, modals, and API payloads |
| **Styling** | **Tailwind CSS & CSS Modules** | Utility styling alongside scoped component stylesheets (`BasketsModal.module.css`, `BasketDetail.module.css`) |
| **State Management** | **Zustand** | Client state across `useBasketStore` (active cart/items) and `useBasketsStore` (multi-basket list, roles, optimistic updates, and rollbacks) |
| **Icons** | **lucide-react** | Icon set used across modals, cards, and basket controls |
| **Database** | **Amazon DynamoDB & AWS SDK v3** | Primary persistence using `crewbasket_data` (single-table design for baskets, `MEMBER#*` roles, `ITEM#*` snapshots, and `GSI1` queries) and `crewbasket_products` for the catalog |
| **Data Seeding** | **Kaggle Datasets, `csv-parse` & `tsx`** | Product catalog imported and deduplicated into `crewbasket_products` via `scripts/seed-products-dynamodb.ts` |
| **Testing** | **Vitest & Testing Library (`jsdom`)** | Unit and component testing for stores and modals |

---

## DynamoDB Single-Table Schema (`crewbasket_data`)

| Entity | `PK` | `SK` | Key Attributes |
| :--- | :--- | :--- | :--- |
| **Basket Meta** | `BASKET#<basketId>` | `META` | `basketId`, `name`, `type` (`solo` \| `shared`), `inviteCode`, `ownerUid`, `status` |
| **Member** | `BASKET#<basketId>` | `MEMBER#<uid>` | `GSI1PK` (`USER#<uid>`), `GSI1SK` (`BASKET#<basketId>`), `uid`, `displayName`, `role` |
| **Item** | `BASKET#<basketId>` | `ITEM#<productId>` | `product_id`, `product_name`, `discounted_price`, `actual_price`, `quantity`, `img_link`, `addedByUid` |

---

## Installation

1. **Clone the repository:**

   ```bash
   git clone git@github.com:rishabhjn13/CrewBasket.git
   ```

2. **Navigate to the project directory:**

   ```bash
   cd CrewBasket
   ```

3. **Install dependencies:**

   ```bash
   npm install
   ```

4. **Configure environment variables:** Create `.env.local` in the project root (prefer IAM roles, STS, or AWS SSO over static access keys where possible):

   ```env
   AWS_REGION=ap-southeast-2
   NEXT_PUBLIC_AWS_REGION=ap-southeast-2
   DYNAMODB_BASKETS_TABLE=crewbasket_data
   DYNAMODB_PRODUCTS_TABLE=crewbasket_products
   DYNAMODB_GSI1_NAME=GSI1
   
   # Optional: only if using Cognito auth
   NEXT_PUBLIC_COGNITO_USER_POOL_ID=
   NEXT_PUBLIC_COGNITO_CLIENT_ID=
   
   # Optional: only if not using IAM roles / SSO / credential providers
   AWS_ACCESS_KEY_ID=
   AWS_SECRET_ACCESS_KEY=
   ```

5. **Start the development server:**

   ```bash
   npm run dev
   ```

6. **Open the app:** Visit `http://localhost:3000`.

---

## Running Tests

```bash
npm test
```

---
## Visual Preview

#### Login

![Login](docs/screenshots/login.png)

#### Signup

![Signup](docs/screenshots/signup.png)

#### Basket Modal

![Basket Modal](docs/screenshots/basket-modal.png)

### Basket Detail
![Basket Detail](docs/screenshots/basket-detail.png)

#### Search Page

![Product Catalog](docs/screenshots/search-1.png)
![Product Catalog](docs/screenshots/search-2.png)


#### Checkout

Delivery Address
![Checkout](docs/screenshots/checkout-1.png)
![Checkout](docs/screenshots/checkout-2.png)
Review
![Review](docs/screenshots/checkout-3.png)
![Review](docs/screenshots/checkout-4.png)
Payment
![Payment](docs/screenshots/checkout-5.png)
Confirmation
![Confirmation](docs/screenshots/checkout-56.png)



## License

This project is open source and available under the [MIT License](LICENSE).