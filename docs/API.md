# Inkspire REST API Reference (`/api/v1`)

## Authentication (`/auth`)
- `POST /auth/register` — Register account + initialize `user_settings` and `free` subscription
- `POST /auth/login` — Login via email or username
- `POST /auth/logout` — Sign out acknowledgement
- `GET /auth/me` — Current user profile, settings, unread notification count
- `POST /auth/forgot-password` — Generate SHA-256 hashed 30-min reset token
- `POST /auth/reset-password` — Reset password using token
- `POST /auth/change-password` — Update password (authenticated)

## Users & Social Graph (`/users`)
- `GET /users/discover/recommended` — Recommended voices to follow
- `GET /users/:username` — Public author profile + publications + follow status
- `PUT /users/me` — Update profile details & social links
- `POST /users/me/avatar` | `POST /users/me/cover` — Upload profile images
- `GET /users/me/settings` | `PUT /users/me/settings` — Notification, privacy & feed topic settings
- `POST /users/:id/follow` | `DELETE /users/:id/follow` — Follow / unfollow author
- `GET /users/:id/followers` | `GET /users/:id/following` — Paginated lists

## Articles & Feeds (`/articles`)
- `GET /articles/feed` — `tab=for_you|following|featured|trending|latest`, `category`, `tag`, `author`, `publication`, `page`, `limit`
- `GET /articles/categories` — Categories with story counts
- `GET /articles/tags/recommended` — Top tags
- `GET /articles/my/stories` — Author's drafts, scheduled, published stories
- `POST /articles` — Create story/draft
- `GET /articles/:id/edit` — Fetch story for editing
- `PUT /articles/:id` — Update / autosave / publish / schedule story
- `DELETE /articles/:id` — Delete story
- `GET /articles/:id/versions` | `POST /articles/:id/versions/:versionId/restore` — Version history
- `GET /articles/:slug` — Read story (increments views, logs reading history, gates `members_only`, returns highlights & related stories)

## Engagement (`/engagement`)
- `POST /engagement/articles/:id/clap` — Clap up to 50 times per user
- `POST /engagement/articles/:id/bookmark` | `DELETE /engagement/articles/:id/bookmark` | `GET /engagement/bookmarks`
- `POST /engagement/articles/:id/progress` | `GET /engagement/history` | `DELETE /engagement/history`
- `POST /engagement/articles/:id/highlights` | `PUT /engagement/highlights/:id` | `DELETE /engagement/highlights/:id`
- `GET /engagement/articles/:id/comments` | `POST /engagement/articles/:id/comments` | `DELETE /engagement/comments/:id`
- `POST /engagement/comments/:id/replies` | `DELETE /engagement/replies/:id`
- `POST /engagement/reports` — Report content

## Publications (`/publications`)
- `GET /publications` | `GET /publications/my/all` | `POST /publications`
- `GET /publications/:slug` | `PUT /publications/:slug` | `POST /publications/:slug/upload`
- `GET /publications/:slug/members` | `POST /publications/:slug/members` | `POST /publications/:slug/invites/respond`
- `PUT /publications/:slug/members/:userId` | `DELETE /publications/:slug/members/:userId`
- `POST /publications/:slug/submissions` | `GET /publications/:slug/submissions` | `POST /publications/:slug/submissions/:subId/review`

## Search, Notifications, Analytics, Membership & Admin
- `GET /search/suggestions` | `GET /search`
- `GET /notifications` | `POST /notifications/:id/read` | `POST /notifications/read-all`
- `GET /analytics/me`
- `GET /membership/plans` | `GET /membership/status` | `POST /membership/subscribe` | `POST /membership/cancel`
- `GET /admin/stats` | `GET/PATCH /admin/users` | `GET/PATCH/DELETE /admin/articles` | `GET/PATCH /admin/publications` | `POST/DELETE /admin/categories` | `GET/PATCH /admin/reports`
- `POST /uploads/image`
