# Inkspire Feature Checklist

## Phase 1: Project Architecture & Original UI Design
- [x] Project directory layout (`backend/`, `frontend/`, `database/`, `docs/`)
- [x] Normalized 20-table MySQL schema (`database/schema.sql`)
- [x] Original branding (**Inkspire**), color palette, editorial typography (`Newsreader` + `Plus Jakarta Sans` + `JetBrains Mono`)
- [x] Frontend base design system, API client, and shared layout shell

## Phase 2: Authentication & Database
- [x] Database init & rich seed script (`initDb.js`, `seedDb.js`)
- [x] User registration, login, logout, JWT middleware, bcrypt hashing
- [x] Forgot password & reset password workflow
- [x] Profile management, avatar/cover upload, bio, social links, account settings

## Phase 3: Article Creation, Editor, Drafts & Publishing
- [x] Tiptap distraction-free editor (title, subtitle, formatting toolbar, headings, lists, blockquotes, links, inline images, undo/redo)
- [x] Autosave drafts & draft status indicator
- [x] Version history snapshots (`article_versions`)
- [x] Custom slugs, cover image upload, reading time calculation
- [x] Preview before publishing, publish immediately, and scheduled publishing worker

## Phase 4: Homepage Feeds, Reading Pages & Search
- [x] Personalized ("For You"), Following, Latest, Trending, Featured, and Category feeds
- [x] Recommended topics & recommended authors sidebar
- [x] Pagination / infinite load more
- [x] Clean reading page with progress bar, reading time, author & publication headers
- [x] Full-text search & suggestions (articles, authors, publications, topics) with filters

## Phase 5: Claps, Highlights, Comments, Bookmarks & Following
- [x] Multi-clap interaction (up to 50 per user) with live counter & animation
- [x] Text selection highlighting & attached highlight notes
- [x] Comments & nested comment replies
- [x] Bookmarks (Reading List) & Reading History tracking
- [x] Follow / unfollow authors & followers/following lists
- [x] Related articles & share links

## Phase 6: Profiles, Publications & Notifications
- [x] Public author profile pages
- [x] Complete Publication system (create, logo/cover, homepage, invite writers/editors, roles)
- [x] Submit articles to publications, editor accept/reject workflow
- [x] Real-time Socket.IO & persistent notifications (follows, claps, comments, replies, invites, decisions)

## Phase 7: Analytics, Admin Panel & Membership
- [x] Writer & Reader Studio Dashboard (stories, drafts, scheduled, reading list, history, stats, settings)
- [x] Membership tiers (Free / Patron Monthly & Annual) & `members_only` gating architecture
- [x] Admin panel (users, articles, publications, categories, reported content, platform stats)

## Phase 8: Testing, Security & Documentation
- [x] Backend unit tests & frontend production build verified
- [x] Security hardening (HTML sanitization, rate limiting, SQL parameterization, Helmet, RBAC)
- [x] Architecture, API & Setup documentation
