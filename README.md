# EventHive API

EventHive is a backend REST API for managing community events, ticket reservations with seat-count inventory, and role-based access (`attendee` and `organizer`).

## Live Links

- **Live API URL:** https://eventhive-api-beta.vercel.app
- **Interview Video:** https://drive.google.com/file/d/1xX4KME5sQ8-mRW8oJOWlIkt7I4sPMGoq/view?usp=drive_link

## Tech Stack

- Node.js & TypeScript (`strict: true`)
- Express 5.x (layered architecture: `route` -> `controller` -> `service`)
- PostgreSQL with native `pg` (`Pool`) and parameterized SQL queries (`$1, $2`)
- `bcrypt` for password hashing
- `jsonwebtoken` for JWT authentication
- Deployed on Vercel with `tsup`

## Project Structure

```text
├── README.md
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── vercel.json
├── .env.example
└── src/
    ├── app.ts
    ├── server.ts
    ├── types/
    │   └── express.d.ts
    ├── config/
    │   ├── env.ts
    │   └── db.ts
    ├── middleware/
    │   ├── auth.middleware.ts
    │   └── error.middleware.ts
    ├── utils/
    │   ├── AppError.ts
    │   └── parseId.ts
    └── modules/
        ├── auth/
        ├── event/
        └── booking/
```

## Setup Instructions

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file based on `.env.example`:
   ```env
   PORT=5000
   DATABASE_URL=postgresql://username:password@host/dbname?sslmode=require
   JWT_SECRET=your_super_secret_key_here
   JWT_EXPIRES_IN=7d
   ```
3. Run in development mode:
   ```bash
   npm run dev
   ```
   The database tables (`users`, `events`, `bookings`) are created automatically on startup.
4. Build and run in production:
   ```bash
   npm run build
   npm start
   ```

## Authentication

Protected endpoints require a JWT token in the `Authorization` header. Both formats are supported:

- `Authorization: Bearer <JWT_TOKEN>`
- `Authorization: <JWT_TOKEN>`

## API Endpoints

### Auth
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/signup` | Public | Register a new user (`role` defaults to `attendee`) |
| `POST` | `/api/v1/auth/login` | Public | Log in and receive JWT token |

### Events
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/events` | Organizer | Create a new event (`available_seats = total_seats`) |
| `GET` | `/api/v1/events` | Public | List all events (supports `?search=` query) |
| `GET` | `/api/v1/events/:id` | Public | Get a single event with organizer info |
| `PATCH` | `/api/v1/events/:id` | Owner Organizer | Update event fields and recalculate `available_seats` |
| `DELETE` | `/api/v1/events/:id` | Owner Organizer | Delete event (blocked if confirmed bookings exist) |

### Bookings
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/bookings` | Authenticated | Book tickets (organizers cannot book own events) |
| `GET` | `/api/v1/bookings` | Authenticated | Get the logged-in user's bookings |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Booking Owner | Cancel a booking and restore seats |
