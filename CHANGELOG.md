# Changelog

## 0.8.0 — 2026-12-17
### Added
- Added member-facing reports for catalog entries and platform issues, with content targets supported by the moderation queue, with reason categories, optional details, ownership validation, duplicate-report cooldowns, and a protected submission Edge Function.
- Connected submitted reports to the existing moderation queue in the admin Content workspace.
- Added a dedicated platform Settings workspace with individually permissioned read/edit access for registration availability, site announcements, and report submissions.
- Added protected platform settings storage and a public-safe configuration endpoint; announcements display in the member app and registration availability is enforced by a database trigger as well as the sign-up UI.
### Security
- Platform settings are stored in an RLS-enabled table with no direct browser access.
- Report creation validates the signed-in reporter, target ownership, allowed reasons, report availability, and a per-target cooldown server-side.


## 0.7.0 — 2026-12-17
### Added
- Added global content administration for recent member library entries and collections, including permission-gated removal and collection visibility moderation.
- Added a reports review workspace with independently permissioned report viewing and status management.
- Added server-side account controls for session revocation, account bans/unbans, and permanent account deletion, with owner/self-delete protections and audit records.
- Added sign-in IP event capture, a 30-day retention policy, and permission-filtered IP history in the account inspector.
- Added dedicated server-side control endpoints that re-check each permission before every privileged action; browser visibility is not treated as authorization.
### Security & privacy
- IP history stores sign-in IP addresses only, is visible only with `users.ip.view`, and is automatically purged after 30 days by a scheduled database job.
- Session revocation deletes refreshable sessions; already-issued access tokens remain valid until their normal expiry.
- Account deletion preserves audit records while cascading the deleted member's account-owned data.


## 0.6.0 — 2026-12-17
### Added
- Expanded the permission catalogue into individually assignable account privacy, profile, library, collections, social, catalog, moderation, audit, and platform-settings capabilities.
- Added a server-side account inspector Edge Function. Email, phone, authentication metadata, profile, saved library, personal lists, follows, and activity are returned only when the caller has the corresponding permission.
- Added a protected audit table recording which staff account accessed which user's data scopes.
- Added an explicit IP-history permission; the inspector clearly reports that historical IP collection is not configured and does not fabricate data.
### Security
- Kept Supabase service-role credentials server-side in the Edge Function; no privileged key is shipped to the browser.
- Added per-scope permission checks before sensitive account data is queried or returned.


## 0.5.3 — 2026-12-17
### Improved
- Removed the large LumenLists Control Room / Administration banner from the admin workspace.
- Aligned the admin navigation rail and active page content to begin at the same vertical position.


## 0.5.2 — 2026-12-17
### Improved
- Reworked administration into a wider, unified desktop workspace with persistent section navigation and a compact role selector beside one continuous permission editor.
- Replaced the overview's individual metric-card treatment with a compact, segmented metrics strip.
- Flattened secondary admin surfaces into clearer working areas, reducing nested cards and excess visual framing.
- Improved permission grouping, row density, role selection states, and responsive behavior across tablet and mobile.

# Changelog

## 0.5.1 — 2026-12-17
### Improved
- Reworked the administration control room with a more spacious visual hierarchy, larger typography, refined surfaces, and clearer navigation.
- Expanded overview metrics into balanced cards with better spacing and hover feedback.
- Improved member directory readability, staff assignment panels, role configuration, and permission controls.
- Refined activity and audit entries for easier scanning.
- Added responsive layouts tuned for tablet and mobile widths, including more comfortable touch targets and horizontal workspace navigation.

# Changelog

## 0.5.0 — 2026-12-17
### Added
- Secure, database-backed LumenLists administration control room with platform overview metrics, member directory, staff roles, individual permission overrides, and activity/audit views.
- Built-in Owner, Administrator, Manager, Moderator, and Helper role templates.
- Custom staff role creation with granular default permissions.
- Per-staff-member permission overrides that take precedence over role defaults.
- Permanent owner assignment for the existing LumenListsOwner profile, protected from role changes, permission overrides, and removal.
- Supabase Row Level Security policies and private authorization helpers enforcing permissions server-side; admin navigation is hidden from accounts without dashboard access.
- Automatic audit records for staff, role, and permission changes.

### Security
- Admin access is enforced by Postgres authorization and RLS, not just frontend visibility.
- Owner identity is bound to the existing owner profile ID; the Owner role cannot be assigned through the staff manager.
- No service-role key or privileged secret is exposed to the browser.
- Permission overrides require a staff role assignment and inherit role defaults when reset.

### Notes
- Moderation, account suspension, and report workflows are not implemented yet; permissions currently reflect the admin features that exist in this release.
- Version bumped to 0.5.0.

# Changelog

## 0.4.7 — 2026-12-17
### Fixed
- Replaced competing per-account Supabase auth clients with durable device-local session snapshots managed by the primary auth client.
- Save each newly added account immediately, preserve the active account before switching, and retain refreshed sessions after a successful switch.
- Account sessions remain local to the browser/device; passwords are never stored.


## 0.4.6 — 2026-12-17
### Changed
- Switch account now opens a device account picker instead of signing out.
- Added Add new account and Manage accounts flows.
- Added device-local account session storage so multiple accounts can remain signed in independently on one device.
- Switching accounts restores the selected account session without ending the previous account's session.
- Removing an account from Manage accounts only removes its saved session from this device; it does not delete its profile or cloud library.


## 0.4.5 — 2026-12-16
### Changed
- Moved Help above the account actions in the profile dropdown.
- Split the dropdown footer into equal-width Sign out and Switch account actions.
- Centralized session-ending helpers in the backend layer: Sign out ends all active sessions, while Switch account clears only the current device session.
- Preserved user data and database records when changing accounts; no schema migration was required.


## 0.4.4 — 2026-12-17
### Changed
- Removed the header Add button and its quick-actions dropdown from the navigation.
- Moved Help into the bottom of the profile dropdown, below a dedicated divider.
- Kept the profile trigger visible on mobile so the updated dropdown remains accessible.
- Version bumped to 0.4.4.


## 0.4.3 — 2026-12-17
### Fixed
- Prevented the library status dropdown from collapsing into a tiny square on mobile.
- Gave status its own full-width row and increased its touch target and text size; progress and score remain available beneath it.
- Version bumped to 0.4.3.


## 0.4.2 — 2026-12-17
### Changed
- Collection status tabs and counts now reflect the selected collection rather than the entire library.
- Grouped library actions and retained collection assignment and removal controls on mobile.
- Improved compact-screen layout for tracking controls and season progress.
- Version bumped to 0.4.2.

# Changelog

## 0.4.1 — 2026-12-17
### Changed
- Increased collection/library search size and made it full-width on mobile.
- Clarified collection context and made search placeholders reflect the active collection.
- Reworked the Add menu into a clearer quick-actions panel with better mobile positioning.
- Rebuilt library rows so status, progress, score, collection assignment and removal controls remain usable on narrow screens.
- Improved collection assignment and season-progress popover positioning, touch targets, focus states and responsive spacing.
- Version bumped to 0.4.1.

# Changelog

## 0.4.0 — 2026-12-17
### Added
- Add-to-list flow now supports assigning a title to one or more existing collections at save time.
- Clear visual status choices for Planning, In progress, Completed, Paused and Dropped.
- More prominent selected-title artwork and metadata in the tracking dialog.

### Changed
- Refined catalog cards, library rows, collection tiles, detail dialogs, navigation menus and account menus.
- Improved dialog sizing, scrolling, spacing, focus visibility and responsive layouts for mobile and desktop.
- Improved season progress presentation and collection selection controls.
- Version bumped to 0.4.0.

# Changelog

## 0.3.0 — 2026-12-17
### Added
- Automatic anime season grouping using AniList PREQUEL/SEQUEL relationships.
- Conservative grouping limited to TV and TV_SHORT anime; spin-offs, side stories, alternate versions, movies, OVAs, ONAs and specials are excluded.
- Season-by-season episode tracking in the Add to list dialog.
- Combined series episode totals and individual season progress in the library.
- Quick-add resolves the full series and marks all known episodes as completed.
- Existing series-season IDs are recognized to avoid adding another season as a duplicate library entry.
- Loading feedback while season relationships are resolved.

### Changed
- Library progress can be edited by season or as an aggregate series total.
- Marking a series Completed fills each known season's episode progress.
- Version bumped to 0.3.0.

### Changed
- Account access is configured for email/password sign-up and sign-in without email confirmation during development.
- Removed password-reset email requests and confirmation-email messaging while email delivery is disabled.

### Configuration still required
- Turn off **Confirm email** in Supabase Authentication > Providers > Email. Email confirmation cannot be disabled through the connected Supabase tools, so this dashboard setting remains a manual step.
- Custom SMTP is not needed while confirmation and password-reset emails are disabled. Re-enable email confirmation and configure a verified sender before public launch.

## 0.2.0 — 2026-12-17
### Added
- Dedicated LumenLists Supabase production project.
- Email/password account creation and sign-in UI.
- Email confirmation messaging and password-reset email request.
- Profile and user-settings records created automatically for new accounts.
- Persistent database-backed library entries and custom collections.
- Collection membership persistence.
- User-specific Row Level Security policies across profile, library, collections, follows, settings and activity data.
- Avatar storage bucket with per-user upload/update/delete policies.
- Pinned Supabase JS dependency.
- Versioned SQL schema migration source.

### Changed
- Library poster quick-add defaults to Completed and stores available catalog episode/chapter totals as progress.
- Anime details use an Add to list tracking flow.
