# Inkspire — Architecture & Design Specification

## 1. Brand & Visual Identity
- **Brand Name:** Inkspire (`inkspire.press`)
- **Tagline:** *Where Every Story Finds Its Voice.*
- **Product Description:** A modern publishing and storytelling platform where writers create, publish, discover, and share meaningful stories.
- **Visual Aesthetic:** Warm editorial paper & ink — tactile, calm, typographically rich, completely distinct from Medium's white/green aesthetic.
- **Color Palette:**
  - Canvas Paper: `#FAF8F5` (warm ivory)
  - Elevated Surface: `#FFFFFF`
  - Subtle Surface / Pill: `#F2EDE6`
  - Ink Primary: `#1A1816`
  - Ink Secondary: `#5C5752`
  - Ink Muted: `#8A837C`
  - Hairline Border: `#E6DFD5`
  - Primary Accent (Terracotta Vermilion): `#B84A2F` (hover `#9E3C24`)
  - Secondary Accent (Forest Sage): `#2A5C45` (membership / verified / published badges)
  - Highlight Tint: `#FDF0C4`
- **Typography:**
  - Editorial Display & Article Serif: `Newsreader` (headings, pull quotes, long-form article prose)
  - UI Sans: `Plus Jakarta Sans` (navigation, buttons, metadata, dashboard)
  - Monospace: `JetBrains Mono` (code blocks, reading telemetry, API/slug previews)

## 2. System Architecture

```
Inkspire/
├── backend/
│   ├── server.js                    # HTTP + Socket.IO entrypoint + scheduled publisher cron
│   ├── src/
│   │   ├── app.js                   # Express app setup, security, CORS, routes, error handler
│   │   ├── config/
│   │   │   ├── db.js                # MySQL2 connection pool + query helpers
│   │   │   ├── env.js               # Environment configuration
│   │   │   └── cloudinary.js        # Cloudinary SDK + local /uploads fallback
│   │   ├── middleware/
│   │   │   ├── auth.js              # JWT verification (required & optional) + RBAC
│   │   │   ├── errorHandler.js      # Centralized error handler & AppError class
│   │   │   ├── upload.js            # Multer memory/disk middleware
│   │   │   └── validate.js          # Express-validator / schema validation wrapper
│   │   ├── models/                  # Parameterized SQL data access layer
│   │   ├── services/                # Business logic, notifications, reading time, scheduling
│   │   ├── controllers/             # HTTP request/response orchestration
│   │   ├── routes/                  # Modular REST endpoints (/api/v1/...)
│   │   ├── validators/              # Input validation rules
│   │   └── utils/                   # Slugify, pagination, readingTime, sanitizer, tokens
├── database/
│   ├── schema.sql                   # Normalized 20-table MySQL 8.0 schema
│   └── seed.sql                     # Rich initial categories, tags, sample users & stories
├── frontend/
│   ├── index.html
│   ├── src/
│   │   ├── api/                     # Axios instance + domain API modules
│   │   ├── context/                 # AuthContext, SocketContext, ToastContext
│   │   ├── components/              # Brand logo, Editorial layout, ArticleCard, TiptapEditor, etc.
│   │   ├── pages/                   # Public feeds, Reader, Editor, Dashboard, Publications, Admin, etc.
│   │   └── utils/                   # Date formatting, reading time, safe HTML helpers
└── docs/
    ├── ARCHITECTURE.md
    ├── API.md
    └── FEATURE_CHECKLIST.md
```

## 3. Page Structure & User Workflows
1. **Editorial Homepage (`/`)**:
   - Logged-out: Editorial masthead hero, Featured Essay showcase, Curated topic tabs, Trending on Inkspire, Latest stories, Membership pitch.
   - Logged-in: Personalized tabs (`For You`, `Following`, `Featured`, `Trending`, `Latest`, plus topic/category pills), sticky right rail with Recommended Topics, Recommended Authors (`Follow` inline), and Saved Reading List preview.
2. **Topic / Category & Tag Pages (`/topic/:slug`, `/tag/:slug`)**:
   - Topic header, follower/story counts, Featured & Latest stories in category, related tags.
3. **Distraction-Free Studio Editor (`/write`, `/edit/:id`)**:
   - Minimal top bar: Brand mark, Draft status (`Saved just now` / `Saving...`), Preview modal toggle, Version history drawer, Publish / Schedule / Submit to Publication popover.
   - Tiptap rich-text canvas: Title & Subtitle inputs, cover image drag/upload/URL, rich formatting bubble & fixed toolbar (Headings H2/H3, Bold, Italic, Strike, Code, Blockquote, Bullet/Ordered lists, Links, Inline image upload, Horizontal rule, Undo/Redo), auto-save debounce + manual save + version snapshot.
4. **Immersive Article Reading Page (`/story/:slug`)**:
   - Top scroll reading progress bar.
   - Publication masthead banner (if published in a publication), author header with Follow button, reading time, published date, membership gate for `members_only` articles (with graceful preview & upgrade CTA).
   - Sticky left engagement rail: Multi-clap button (up to 50 claps per user with animated count & burst), Comments count drawer trigger, Bookmark toggle, Share link/copy.
   - Text selection popover: Highlight passage & optionally attach a personal or public margin note; existing highlights rendered inline with note tooltip/drawer.
   - Slide-over Comments & Nested Replies drawer + Related Articles & Author/Publication cards at bottom.
5. **Search & Discovery (`/search`)**:
   - Instant debounced search dropdown in navbar + dedicated `/search?q=...&tab=articles|authors|publications|topics` with sorting and category filters.
6. **User Profile (`/u/:username`)**:
   - Banner/avatar, bio, social links, follower/following counts (clickable modal lists), Follow toggle, tabs for Stories, Lists/Bookmarks, About, Publications.
7. **Publications (`/publications`, `/pub/:slug`, `/pub/:slug/manage`)**:
   - Browse publications, create publication (name, slug, tagline, description, logo, cover), Publication homepage with featured story & writer roster, Owner/Editor management console: invite writers/editors, accept/reject article submissions with editor notes, manage published stories.
8. **Writer & Reader Studio Dashboard (`/dashboard`)**:
   - Stories (Published, Drafts, Scheduled), Reading List (Bookmarks organized by list), Reading History (with progress & clear option), Audience & Analytics (views, claps, comments, top articles, follower growth), Followers/Following, Account & Notification Settings.
9. **Notifications (`/notifications` + real-time Navbar Bell via Socket.IO)**:
   - Real-time toast & unread badge for follows, claps, comments, replies, publication invites (accept/decline inline), submission decisions.
10. **Membership (`/membership`)**:
    - Free vs Inkspire Patron (Monthly/Annual) comparison, subscription activation/cancellation architecture (mock payment provider cleanly isolated for future Stripe integration).
11. **Admin Moderation Console (`/admin`)**:
    - Platform KPIs, User management (roles, verify, suspend), Article moderation (feature, unpublish, delete), Publication verification/suspension, Category CRUD, Reported content queue (resolve/dismiss).
