# FixMate — Repair Service Marketplace

FixMate is a repair-service marketplace that connects customers with technicians. Customers can discover repair services and submit booking requests, technicians can manage their services and requests, and administrators can review platform users, services, and bookings.

This README is based on the FixMate backend source shared for this project, together with the frontend structure and features developed in the project.

## Project features

### Customers
- Browse and view repair services.
- Submit a repair-service booking request.
- View their bookings.
- Pay for an eligible booking through Stripe Checkout.
- View payment records.

### Technicians
- Add and update repair services.
- View their own services by technician email.
- View pending booking requests.
- View requests that are in progress.

### Administrators
- View registered users.
- View all services.
- View all booking requests.
- Review platform activity through the admin dashboard.

> The current backend source exposes read and update endpoints for these workflows. Authentication and role-based access control are not implemented in the supplied server code yet; see [Security and production notes](#security-and-production-notes).

## Technology

### Frontend
- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide React

### Backend
- Node.js
- Express.js
- MongoDB Node.js driver
- Stripe
- CORS
- dotenv

### External services
- **Stripe Checkout** for card payments.
- **ImgBB** for hosting profile and service images (used by the frontend workflow; the supplied backend file does not define an ImgBB upload endpoint).

## Repository structure

The frontend structure developed for FixMate follows this general organization. Adjust names if your local repository differs.

```text
fixmate/
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── dashboard/
│   │   │   │   ├── admin/
│   │   │   │   │   ├── users/
│   │   │   │   │   ├── services/
│   │   │   │   │   └── requests/
│   │   │   │   ├── customer/
│   │   │   │   │   └── bookings/
│   │   │   │   └── technician/
│   │   │   │       └── requests/
│   │   │   ├── services/
│   │   │   │   └── [id]/
│   │   │   └── ...
│   │   ├── components/
│   │   │   ├── dashboard/
│   │   │   │   ├── admin/
│   │   │   │   ├── customer/
│   │   │   │   └── technician/
│   │   │   ├── services/
│   │   │   └── ui/
│   │   └── ...
│   └── .env.local
│
└── backend/
    ├── server.js
    ├── package.json
    └── .env
```

The supplied backend source is an ES-module Express server. Its actual filename and package scripts were not included, so `server.js` above is a suggested name only.

## Getting started

### Requirements

- Node.js
- npm
- A MongoDB database
- A Stripe account and secret key for payment functionality

### 1. Configure the backend

Create a `.env` file in the backend directory:

```env
PORT=8000
MONGODB_CLIENT=mongodb+srv://<username>:<password>@<cluster>/<database-options>
CLIENT_URL=http://localhost:3000
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
```

Environment variables used by the supplied backend:

| Variable | Purpose |
|---|---|
| `PORT` | Express server port; defaults to `8000` |
| `MONGODB_CLIENT` | MongoDB connection URI |
| `CLIENT_URL` | Frontend URL used for Stripe success and cancel redirects; defaults to `http://localhost:3000` |
| `STRIPE_SECRET_KEY` | Stripe secret key; Stripe payment routes return an error if it is not configured |

Keep `.env` out of version control. Do not put the Stripe secret key in a frontend environment variable.

### 2. Install and run the backend

```bash
git clone git@github.com:shakhawat06/fixmate-server.git
cd backend
npm install
npm start
```

If the backend package does not define a `start` script, add one that runs your actual server entry file, or run that file directly, for example:

```bash
node server.js
```

The server listens on port `8000` by default.

### 3. Configure the frontend

Create `.env.local` in the Next.js frontend directory:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Set this to the deployed backend URL when deploying the frontend.

### 4. Install and run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## MongoDB collections

The supplied backend connects to the `fixmate` database and uses these collections:

| Collection | Purpose |
|---|---|
| `user` | Registered user records |
| `services` | Technician repair-service listings |
| `request` | Customer booking requests |
| `payments` | Verified Stripe payment records |

### Service records

The frontend service workflow uses fields such as:

| Field | Purpose |
|---|---|
| `_id` | MongoDB document ID |
| `title` | Service title |
| `category` | Repair category |
| `description` | Service description |
| `image` | Service image URL |
| `basePrice` | Starting service price |
| `estimatedDuration` | Estimated repair duration |
| `serviceMode` | Home visit or shop drop-off |
| `serviceArea` | Service location/coverage area |
| `technicianName` | Technician display name |
| `technicianEmail` | Technician email |
| `approvalStatus` | Service review status |
| `isAvailable` | Service availability |

The supplied backend stores the service request body as received, so the exact fields depend on the frontend payload.

### Booking request records

The payment and request routes use booking fields including:

| Field | Purpose |
|---|---|
| `_id` | MongoDB document ID |
| `serviceId` | Related service ID |
| `title` | Booked service title |
| `price` | Booking amount |
| `userEmail` | Customer email |
| `technicianEmail` | Assigned technician email |
| `status` | Booking status |

The frontend may also store customer display information and an image URL. The backend source uses `status` (not `stutus`) and `image` is not read by the payment workflow.

### Payment records

After Stripe payment verification, the backend stores:

- `bookingId`
- `serviceId`
- `title`
- `amount`
- `currency`
- `method`
- `stripeCheckoutSessionId`
- `stripePaymentIntentId`
- `customerEmail`
- `technicianEmail`
- `status`
- `paidAt`

## REST API

The following endpoints are present in the supplied Express server.

### General and users

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Basic server response |
| `GET` | `/users` | Return all user records |

### Services

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/add-service` | Insert a service document |
| `GET` | `/services` | Return all services |
| `GET` | `/services?technicianEmail=email` | Return services for a technician |
| `GET` | `/services/:id` | Get one service by MongoDB ID |
| `PATCH` | `/services/:id` | Update service fields |

### Booking requests

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/request` | Create a booking request |
| `GET` | `/requests/:technicianEmail` | Get a technician's pending requests |
| `GET` | `/in-progress/:technicianEmail` | Get a technician's in-progress requests |
| `GET` | `/my-bookings/:customerEmail` | Get bookings for a customer email |
| `GET` | `/bookings` | Get all requests, newest first |
| `GET` | `/request/:id` | Get one booking request |
| `PATCH` | `/request/:id` | Set a request status to `in progress` |
| `PATCH` | `/request/cancleRequest/:id` | Set a request status to `cancled` |
| `DELETE` | `/request/:id` | Delete a booking request |

### Payments

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/payments` | Return all payment records, newest first |
| `GET` | `/payments/:customerEmail` | Return payment records for a customer |
| `POST` | `/create-checkout-session` | Create a Stripe Checkout Session for a booking |
| `POST` | `/verify-payment` | Verify a Stripe Checkout Session and record payment |

## Stripe payment flow

The supplied backend implements this payment sequence:

1. The frontend sends a booking ID to `POST /create-checkout-session`.
2. The backend loads the booking from MongoDB and uses the stored booking price and title to create the Stripe Checkout Session.
3. Stripe redirects the customer to the configured success or cancel URL.
4. On the success page, the frontend sends the Checkout Session ID to `POST /verify-payment`.
5. The backend retrieves the session directly from Stripe and checks that the payment status is `paid`.
6. The backend checks the session's booking ID and verifies that the paid amount matches the booking price.
7. The backend inserts a payment record and updates the booking status to `completed`.

The payment verification route checks for an existing Checkout Session record to avoid inserting the same payment twice. The supplied code does not implement a Stripe webhook; payment verification is triggered when the customer returns to the application.

**Currency:** The supplied Stripe Checkout code uses `usd`. Make sure the displayed prices and Stripe currency match the actual business requirements before launch.

## Security and production notes

The supplied backend is a useful development foundation, but the following items should be addressed before production:

- **Authentication:** The supplied Express routes do not verify JWTs. Add JWT verification middleware before treating user or technician email parameters as trusted.
- **Authorization:** Restrict `/users`, `/bookings`, `/payments`, and all mutation routes to the appropriate authenticated roles. An admin-only frontend page is not a security boundary.
- **Ownership checks:** Verify that a customer can access only their own bookings and that a technician can access or update only requests assigned to them.
- **Input validation:** Validate request bodies, email values, prices, MongoDB IDs, and allowed status transitions.
- **CORS:** Replace unrestricted `app.use(cors())` with an allowlist of trusted frontend origins.
- **Stripe webhooks:** Consider adding a verified Stripe webhook for reliable payment updates, including cases where a customer closes the browser before returning to the success page.
- **Cancellation spelling:** The current route is `/request/cancleRequest/:id` and writes `cancled`. Consider migrating to a consistently spelled `cancel` route and `cancelled` status, updating existing data and frontend references together.
- **Error handling:** Add centralized Express error handling and handle MongoDB connection failures before starting the server.
- **Secrets:** Store MongoDB, Stripe, and any ImgBB credentials in environment variables, never in source control.

## Deployment

### Frontend
Deploy the Next.js application to Vercel or another platform that supports Next.js. Configure `NEXT_PUBLIC_API_URL` with the public backend URL.

### Backend
Deploy the Express server to a Node.js hosting platform. Configure `PORT`, `MONGODB_CLIENT`, `CLIENT_URL`, and `STRIPE_SECRET_KEY` in the hosting provider's environment settings. Add the deployed frontend origin to the backend CORS allowlist when CORS is restricted.

Make sure the MongoDB cluster allows connections from the backend hosting environment.

## License

Add a license before distributing or accepting contributions to this project.
