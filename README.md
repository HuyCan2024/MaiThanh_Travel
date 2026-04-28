# Travel Glow Platform

Travel booking and community platform built with Node.js, Express, MongoDB, and vanilla browser modules.

## Features

- `/` Home
- `/tours` Browse, search, filter, and book tours
- `/community` Community feed with posts, images, tags, and likes
- `/blogs` Blog listing and article detail
- `/dashboard` Personal dashboard for profile, bookings, posts, and chat access
- `/settings` Local settings for language, currency, display, privacy, notifications, and chat preferences
- `/admin` Admin console for bookings, posts, blogs, chat threads, and stats

## Stack

- Node.js + Express
- MongoDB + Mongoose
- Vanilla JS modules + CSS

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Create `.env` from `.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/travel_glow
JWT_SECRET=change_this_secret
```

3. Seed sample data:

```bash
npm run seed
```

4. Start the app:

```bash
npm run dev
```

Open `http://localhost:5000`.

## Sample Accounts

- Admin: `admin@travelglow.com` / `Admin@123`
- User: `guest@travelglow.com` / `Guest@123`

## Route Summary

### Pages

- `/` home page
- `/tours` tour catalog with sorting and search
- `/community` post feed with create, like, edit, and delete flows
- `/blogs` blog list and detail pages
- `/dashboard` user dashboard for bookings, posts, profile, and chat
- `/settings` user preferences page
- `/admin` admin dashboard and chat console

### API Surface

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/users/me`
- `PATCH /api/users/me`

- `GET /api/tours`
  - supports `q`, `location`, `minPrice`, `maxPrice`, and `sort`
  - returns filters and location facets
- `GET /api/tours/featured`
- `GET /api/tours/:id`
- `POST /api/tours` admin only
- `PUT /api/tours/:id` admin only
- `DELETE /api/tours/:id` admin only

- `POST /api/bookings`
- `GET /api/bookings/mine`
- `PATCH /api/bookings/:id/cancel`
- `GET /api/bookings` admin only
- `PATCH /api/bookings/:id/status` admin only

- `GET /api/posts`
  - supports `tag` and `limit`
- `GET /api/posts/mine`
- `GET /api/posts/:id`
- `POST /api/posts`
- `PATCH /api/posts/:id`
- `DELETE /api/posts/:id`
- `POST /api/posts/:id/like`

- `GET /api/blogs`
  - supports `limit`
- `GET /api/blogs/:id`
- `GET /api/blogs/:slug`
- `POST /api/blogs` admin only
- `PUT /api/blogs/:id` admin only
- `PATCH /api/blogs/:id` admin only
- `DELETE /api/blogs/:id` admin only

- `GET /api/admin/stats` admin only
- `GET /api/admin/calendar` admin only

- `GET /api/chat/support`
  - user support thread with the admin account
  - accepts `readOnly=true` to inspect an existing conversation without creating one
- `GET /api/chat/threads` admin only
- `GET /api/chat/threads/:id/messages`
- `POST /api/chat/threads/:id/messages`

- `GET /api/notifications`
  - supports `page`, `limit`, `category`, and `onlyUnread`
- `GET /api/notifications/unread-count`
- `PATCH /api/notifications/:id/read`
- `PATCH /api/notifications/read-all`

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for production deployment notes:

- Render + MongoDB Atlas
- Docker deployment on VPS or cloud
- environment variables and go-live checklist
