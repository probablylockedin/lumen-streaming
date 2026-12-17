# LumenLists administration

The administration control room is backed by Supabase project `lumenlists-production` (`esmorjcarqqovbnrahqt`). The staff authorization schema was applied as database migrations:

- `20261217022712_add_staff_admin_permissions`
- `20261217022723_harden_owner_and_staff_audit`
- `20261217023149_allow_admin_follow_metrics`
- `expand_granular_admin_permissions_and_access_audit`

## Owner

The permanent owner is the existing `LumenListsOwner` profile (user ID `f856c8c8-aad2-454b-b6b3-8e781da0ddc8`). Its owner assignment is seeded in `staff_members`. The owner role cannot be assigned to another profile, and staff-management policies prevent changing or removing the owner assignment or overriding the owner's permissions.

## Data model

- `staff_permissions`: canonical permission catalogue.
- `staff_roles`: built-in and custom staff roles.
- `staff_role_permissions`: default permissions per role.
- `staff_members`: user-to-role assignments.
- `staff_user_permissions`: per-user overrides. An override supersedes the role default; deleting it restores inheritance.
- `staff_audit_log`: automatic audit events for role, staff-assignment, and permission changes.
- `admin_data_access_log`: records staff access to sensitive account-data scopes; inaccessible to browser roles and written by the server-side inspector only. Actor and target references are nullable so audit history survives account deletion.
- `user_ip_events`: sign-in IP records, inaccessible to browser roles and retained for 30 days.
- `content_reports`: moderation report queue with reporter/target references and review status. Members submit reports through `submit-content-report`; direct browser inserts are not enabled.
- `platform_settings`: service-role-only global settings for registration availability, announcements, and report submissions. Public clients receive only safe display/signup flags from `platform-public-config`.

## Granular account inspection

The `admin-user-inspector` Supabase Edge Function verifies the caller's session, checks each permission independently, and uses the server-only service role to retrieve Auth data. It can return email, phone, authentication status, account security metadata, profile, saved library, personal collections and their items, follows, and activity only when each matching permission is granted. Data-access scopes are audited.

IP history is captured at successful sign-in through `user-security-event`, using the trusted request IP headers available at the Edge Function boundary. Only sign-in events are stored. A scheduled `pg_cron` job removes records older than 30 days; `users.ip.view` is required to see them. Existing historical sign-ins cannot be reconstructed. The inspector returns IP history only when that permission is granted.\n\n`admin-platform-control` provides server-side permission checks for global content retrieval, collection visibility/deletion, saved-library entry deletion, report status updates, session revocation, account bans/unbans, and account deletion. Every operation is checked again against `staff_has_permission` on the server and written to the staff audit log. Session revocation removes refreshable sessions; previously issued access tokens remain valid until their expiry. The protected owner account cannot be banned or deleted, and staff cannot delete their own account through this control. Account deletion cascades the member's owned data while retaining audit records.\n\nThe global library workspace currently moderates member-saved catalog entries, not a separate canonical external AniList catalogue. Report review is available, but a user-facing report submission flow still needs to be connected. No browser-side service-role key is used.

The application also reads the existing `profiles`, `library_items`, `collections`, `user_follows`, and `activity_events` data for the overview and directory.

## Built-in roles

| Role | Default access |
| --- | --- |
| Owner | All permissions; permanently protected |
| Administrator | Configure explicitly; sensitive data permissions are not automatically bundled |
| Manager | Dashboard, member directory, staff directory, content, collections, and audit viewing |
| Moderator | Dashboard, member directory, content, and collection viewing |
| Helper | Dashboard and member directory |

Built-in roles are system-protected. Create a custom role to configure a different permission set.

## Permission catalogue

| Permission | Purpose |
| --- | --- |
| `dashboard.view` | Open the admin overview and platform statistics |
| `users.view` | View member profiles and registration dates |
| `staff.view` | View staff roles, assignments, and permission settings |
| `staff.manage_roles` | Create custom roles and configure their default permissions |
| `staff.manage_members` | Assign or remove staff roles |
| `staff.manage_permissions` | Set individual permission overrides |
| `content.view` | View platform-wide anime and manga library records (legacy RLS scope) |\n| `catalog.view` / `catalog.delete` | View or remove member-saved catalog entries |\n| `catalog.create` / `catalog.edit` | Reserved granular catalog authoring permissions |\n| `collections.moderate` | Change visibility or remove member collections |\n| `reports.view` / `reports.manage` | View reports or update their review status |\n| `users.sessions.revoke` | Revoke a member's refreshable sessions |\n| `users.ban` | Ban or unban a member account |\n| `users.delete` | Permanently delete a member account |\n| `users.ip.view` | View sign-in IP history retained for 30 days |
| `collections.view` | View platform-wide collections |
| `audit.view` | Review staff changes and recorded member activity |

## Enforcement

- Every staff table has Row Level Security enabled.
- Authorization checks run in PostgreSQL through private helper functions and the `staff_has_permission` RPC.
- RLS policies independently protect profiles, library entries, collections, activity, role assignments, and permission changes.
- The frontend hides navigation and controls when access is absent, but the database remains the actual security boundary.
- No service-role key or privileged database secret is shipped to the browser.

## Current scope

The dashboard reflects the tables and workflows that exist today. Account bans, session revocation, account deletion, report review, collection moderation, and member-saved entry removal have server-side controls. A separate canonical AniList catalog editor and user-facing shared-profile moderation surfaces are not included yet. The activity tab shows existing `activity_events` plus the staff audit log.


## Member reports and platform settings

Members can report a catalog entry from its detail view or submit a general platform issue from the account menu. The submission function also supports collection and saved-library targets for future shared-content surfaces. The `submit-content-report` Edge Function validates the authenticated reporter, confirms the target exists, prevents self-reporting, accepts only the supported report reasons, limits details to 1,000 characters, and blocks repeat reports for the same target during a 15-minute cooldown. Reports enter the existing moderation queue and are managed with `reports.view` and `reports.manage`.

The Platform Settings workspace is controlled independently by `settings.view` and `settings.edit`. It currently manages:
- Registration availability. A database trigger on `auth.users` enforces this for all new account creation paths, not only the visible sign-up form.
- A global announcement banner, returned through a public-safe configuration endpoint.
- Whether member report submissions are enabled.

The `platform_settings` table has RLS enabled and no direct browser-role grants or policies. The `admin-platform-control` function checks settings permissions server-side for both reads and updates. The public configuration endpoint returns only registration availability and announcement display fields; it does not expose internal settings metadata.
