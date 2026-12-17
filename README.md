# LumenLists

## Release 0.4.2 — Collection and mobile interaction polish

Collection filters and status counts now stay scoped to the selected collection. Library rows keep status, progress, score, collection assignment, and removal controls accessible on small screens.

## Release 0.4.1 — Responsive interface refinement

Mobile and desktop layouts have been refined with a larger full-width library/collection search, clearer collection context, improved quick-action menu, responsive library rows with accessible progress and status controls, and more reliable popover positioning.

A standalone collection and tracking platform designed to connect with Lumen profiles in a later phase.

## Release 0.4.0 — Interface refinement and improved tracking workflow

The add-to-list dialog has been redesigned with clearer status choices, season progress controls, and optional collection assignment. Layouts, menus, detail views, and responsive behavior have been refined across screen sizes.

## Release 0.3.0 — Persistent backend and season-aware tracking

LumenLists now uses a dedicated Supabase project, separate from Lumen's production database.

### Stack
- React + Vite frontend
- Supabase Auth (email/password, email confirmation, password reset)
- Supabase Postgres with Row Level Security
- Supabase Storage for profile avatars
- AniList GraphQL catalog for anime and manga metadata
- Conservative anime series grouping using AniList PREQUEL/SEQUEL relationships (TV and TV_SHORT only)
- Season-level episode progress, with aggregate series progress stored on the library entry

### Backend data model
- `profiles`: unique usernames, display names, bio, avatar path and visibility settings
- `library_items`: per-user media tracking, progress, status, score, normalized catalog IDs and season metadata
- `collections`: user-created named lists with visibility controls
- `collection_items`: many-to-many membership between library entries and lists
- `user_follows`: foundation for social profiles and following
- `user_settings`: per-user preferences
- `activity_events`: foundation for profile activity feeds

Every exposed user-data table has Row Level Security. User-owned records are scoped to the authenticated user; public profile/library and public collection reads are explicitly controlled by visibility rules. Avatar uploads are restricted to the authenticated user's own storage folder.

### Local development
Create a `.env.local` file:
```env
VITE_SUPABASE_URL=https://esmorjcarqqovbnrahqt.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-project-publishable-key
```
Then run:
```bash
npm install
npm run dev
```

### Deployment
Render builds the Vite app with `npm run build`. The two Vite variables above must be configured as build-time environment variables on the Render Static Site. Never put a Supabase secret/service-role key in the browser.

### Current boundaries
- The current account UI supports email/password signup, sign-in, email confirmation messaging and password-reset email requests.
- Google OAuth is not enabled yet; it requires configuring the Google provider and callback URLs in Supabase.
- Email confirmation and password-reset links target `https://lumenlists-prototype.onrender.com`. Set that exact value as the Supabase Auth Site URL and add it to the allowed redirect URLs before testing.
- Email delivery still uses Supabase's restricted default SMTP until a verified sender domain and custom SMTP credentials are configured. Resend is the recommended SMTP option; host `smtp.resend.com`, port `465`, username `resend`, password = a Resend sending API key. Use a sender address on the verified domain.
- Library entries and collections persist in Supabase. Existing browser-local prototype data is not automatically migrated into accounts.
- Season grouping follows AniList PREQUEL/SEQUEL relationships for TV and TV_SHORT entries. Side stories, alternate versions, movies, OVAs, ONAs and specials are deliberately excluded; AniList's catalog relationships can be incomplete or inconsistent.
- Profile editing, avatar upload UI, social following UI, public profile pages, and Lumen account linking are schema foundations, not yet finished frontend features.

## Versioning
See [CHANGELOG.md](./CHANGELOG.md). The app version is stored in `package.json`.
