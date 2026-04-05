# Zorvyan — Finance dashboard backend

Express.js and MongoDB backend for a finance dashboard: financial records, JWT authentication, role-based access control, aggregated dashboard data, validation, and consistent error responses.

## 🚀 Live Demo & Documentation

| Resource                  | URL                                                          | Description                     |
| ------------------------- | ------------------------------------------------------------ | ------------------------------- |
| **📖 API Documentation**  | [http://localhost:5000/docs](http://localhost:5000/docs)     | Interactive HTML documentation  |
| **🔧 Postman Collection** | `Zorvyan-API.postman_collection.json`                        | Import into Postman for testing |
| **🏥 Health Check**       | [http://localhost:5000/health](http://localhost:5000/health) | Server status endpoint          |
| **📋 README**             | `README.md`                                                  | Complete setup and usage guide  |

### Test Credentials

- **Admin**: `admin@example.com` / `Admin@123`
- **Base URL**: `http://localhost:5000`

## How this maps to the assignment

| Requirement           | Implementation                                                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Users and roles       | `User` model with `admin`, `analyst`, `viewer`; `active` flag; public registration (defaults to **viewer**); **admin** APIs to list/create/update users                     |
| Financial records     | Full CRUD on records with `amount`, `type` (income/expense), `category`, `date`, `note`; **soft delete** via `deletedAt`                                                    |
| Dashboard summaries   | `GET /api/dashboard/summary` returns totals, net balance, recent activity; **analyst** and **admin** also receive category totals plus monthly and weekly trends (ISO week) |
| Access control        | JWT auth loads the user from the database on each request; inactive users cannot use the API; `role` middleware enforces permissions per route                              |
| Validation and errors | Request validation in controllers; `AppError` + centralized handler with appropriate HTTP status codes                                                                      |
| Persistence           | MongoDB via Mongoose                                                                                                                                                        |

## Roles and permissions

| Role        | Records                               | Dashboard `/summary`                                 | User management                               |
| ----------- | ------------------------------------- | ---------------------------------------------------- | --------------------------------------------- |
| **viewer**  | No access to record APIs              | Totals, net balance, recent activity only            | No                                            |
| **analyst** | List (filters, pagination), get by id | Full summary including trends and category breakdown | No                                            |
| **admin**   | Create, read, update, soft-delete     | Full summary                                         | List/create/update users (role, active, name) |

## Assumptions and tradeoffs

1. **Global aggregates**: Dashboard totals and trends are computed over **all** non-deleted records in the database (shared ledger), not scoped per user. Suitable for a single-organization demo; multi-tenant isolation would add owner/tenant fields and query filters.
2. **Self-service registration**: `POST /api/auth/register` always creates a **viewer**. Only an **admin** can create users with other roles or change roles.
3. **Soft delete**: Deleted records are hidden from queries and aggregations but remain in the database (`deletedAt` set).
4. **JWT**: Payload includes `id` and `role`; each request re-loads the user so **role** and **active** changes take effect without a new token (within reason—token expiry still applies).

## Project structure

```
zorvyan/
├── server.js
├── src/
│   ├── app.js
│   ├── controllers/
│   │   ├── Auth.js
│   │   ├── Dashboard.js
│   │   └── recordController.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── role.js
│   ├── models/
│   │   ├── User.js
│   │   └── Record.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── dashboardRoutes.js
│   │   └── recordRoutes.js
│   ├── services/
│   │   ├── authService.js
│   │   ├── dashboardService.js
│   │   └── recordService.js
│   └── utils/
│       ├── AppError.js
│       ├── asyncHandler.js
│       ├── errorHandler.js
│       └── generateToken.js
└── README.md
```

## Setup

**Prerequisites:** Node.js 18+, MongoDB (local or Atlas).

```bash
npm install
# Create a file named `.env` in the project root (see Environment variables below)
npm run dev
```

## Check that it is working

1. **MongoDB must be running** (local `mongod` or an Atlas URI in `.env`).
2. **Install and start**
   - `npm install`
   - `npm run dev` (auto-restart) or `npm start` (single run)
3. **Quick check (no database required for this route)**  
   Open or request: `GET http://localhost:5000/health`  
   You should see: `{"success":true,"message":"Server is running"}`  
   (Use your `PORT` from `.env` if it is not `5000`.)
4. **Database check**  
   In the terminal you should see `Connected to MongoDB`. If you see `MongoDB connection error`, fix `MONGO_URI` and ensure MongoDB is reachable.
5. **API smoke test** (after DB is connected)  
   `POST http://localhost:5000/api/auth/register` with JSON body `{"name":"Test","email":"test@example.com","password":"secret12"}` — expect `201` and a `token`.

6. **Automated check of routes** (Node 18+). In a **second** terminal, while the server is running:

   ```bash
   npm run check:api
   ```

   This hits `GET /health`, register/login, dashboard, permission checks on records/users, and a bogus URL (404).  
   To also test **admin** routes (`GET /api/auth/users`, full record CRUD), use an account with role **admin**:

   **PowerShell**

   ```powershell
   $env:SMOKE_ADMIN_EMAIL="you@example.com"
   $env:SMOKE_ADMIN_PASSWORD="your_admin_password"
   npm run check:api
   ```

   **cmd**

   ```bat
   set SMOKE_ADMIN_EMAIL=you@example.com
   set SMOKE_ADMIN_PASSWORD=your_admin_password
   npm run check:api
   ```

   Override the base URL if needed: `set BASE_URL=http://localhost:3000` then `npm run check:api`.

### All HTTP entry points (quick map)

| URL                      | Method             | Notes                                   |
| ------------------------ | ------------------ | --------------------------------------- |
| `/health`                | GET                | No auth                                 |
| `/api/auth/register`     | POST               | Public                                  |
| `/api/auth/login`        | POST               | Public                                  |
| `/api/auth/users`        | GET, POST          | Admin + Bearer token                    |
| `/api/auth/users/:id`    | PATCH              | Admin + Bearer token                    |
| `/api/records`           | GET, POST          | GET: admin/analyst; POST: admin         |
| `/api/records/:id`       | GET, PATCH, DELETE | GET: admin/analyst; PATCH/DELETE: admin |
| `/api/dashboard/summary` | GET                | Any role + Bearer token                 |

## Environment variables

Create a single file **`.env`** in the project root (this file is listed in `.gitignore` so it is not committed). Example:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/zorvyan
JWT_SECRET=use_a_long_random_string_here
NODE_ENV=development
```

Use a strong `JWT_SECRET` in any shared or production environment.

**Why not two files?** Many projects add `.env.example` as a _template without secrets_ that _is_ committed, while `.env` holds real values and stays private. This repo uses **one** `.env` only; copy the block above when you set up a new machine.

## API overview

### Auth — `/api/auth`

| Method | Path         | Auth   | Description                                                          |
| ------ | ------------ | ------ | -------------------------------------------------------------------- |
| POST   | `/register`  | Public | Register (role `viewer`)                                             |
| POST   | `/login`     | Public | Login; returns JWT                                                   |
| GET    | `/users`     | Admin  | List users                                                           |
| POST   | `/users`     | Admin  | Create user (`name`, `email`, `password`, optional `role`, `active`) |
| PATCH  | `/users/:id` | Admin  | Update `name`, `role`, and/or `active`                               |

**Login / register response shape:**

```json
{
  "success": true,
  "message": "…",
  "data": {
    "token": "<jwt>",
    "user": {
      "id": "…",
      "name": "…",
      "email": "…",
      "role": "viewer",
      "active": true
    }
  }
}
```

Send `Authorization: Bearer <token>` for protected routes.

### Records — `/api/records`

| Method | Path   | Roles          | Description                      |
| ------ | ------ | -------------- | -------------------------------- |
| POST   | `/`    | Admin          | Create record                    |
| GET    | `/`    | Admin, Analyst | List with filters and pagination |
| GET    | `/:id` | Admin, Analyst | Get one                          |
| PATCH  | `/:id` | Admin          | Update                           |
| DELETE | `/:id` | Admin          | Soft delete                      |

**Query parameters (GET list):**

- `type` — `income` or `expense`
- `category` — exact match (case-insensitive)
- `dateFrom`, `dateTo` — ISO date strings; filter on `date`
- `search` — case-insensitive match on `note` or `category`
- `page` — default `1`
- `limit` — default `20`, max `100`

### Dashboard — `/api/dashboard`

| Method | Path       | Roles                  | Description                     |
| ------ | ---------- | ---------------------- | ------------------------------- |
| GET    | `/summary` | Admin, Analyst, Viewer | See role table above for fields |

Optional query: `recentLimit` (default `10`, max `50`) for number of recent records in the payload.

## Response and error format

Success:

```json
{ "success": true, "data": {} }
```

Error:

```json
{ "success": false, "message": "Human-readable message" }
```

Typical status codes: `400` validation/bad input, `401` missing or invalid token, `403` forbidden (role or inactive account), `404` not found, `500` unexpected server error.

## Security notes

- Passwords hashed with bcrypt (10 rounds).
- User passwords are not selected by default; login uses `select("+password")` only for credential checks.
- Prefer HTTPS and a strong `JWT_SECRET` outside local development.

## Optional enhancements (not included)

Rate limiting, refresh tokens, password reset, automated tests, and OpenAPI docs are left as straightforward extensions on this base.

## License

ISC
