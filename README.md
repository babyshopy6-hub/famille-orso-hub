# Famille Orso Hub

Prompt — "Famille Orso" App

What it is

App name: Famille Orso

Description: Famille Orso is a private website for a large extended family whose members don't all necessarily know each other. The platform centralizes family organization: a directory of sub-families, "association board"-style administrative management (President, Treasury, Secretariat, etc.), dues/contributions, events, and discussion spaces. There is no public sign-up — you can only join the family by invitation from a sub-family head who is already a member.

Overview: The app has two clear levels of visibility: a "whole family" space (home, directory, public discussions, events, dues) and a "Board" space restricted to the 8 board office holders (internal discussions, document archive, dues validation). It's a family-governance tool as much as a private social network.

What it needs

Login page

No open sign-up — only: (a) login (email/phone + password), (b) account activation via a one-time invitation link (valid for 7 days) sent by a sub-family head.

Activation screen: personalized welcome ("Welcome to Famille Orso, [First name]"), password setup, confirmation.

Clear message if the link has expired, telling the user to ask their sub-family head for a new one.

Dashboard (Home page)

"Upcoming events" banner (next 3-4 events, clickable card with date/location/title).

Recent announcements feed (latest public discussion posts + validated dues campaigns).

Quick-access buttons/cards to: Directory, Dues, Discussions, Events, and — if the user is a Board member — a separate, visually distinct entry point to the Board area.

Simple indicator if a current dues campaign hasn't been paid yet by the user's sub-family.

Buttons and key actions

"Invite a member" (visible only to sub-family heads).

"I'm coming" on each event (simple toggle, with a confirmed-attendees counter).

"Create a campaign" (Treasury), "Approve" / "Reject" (President/Vice-President when delegated).

"Add a document" (based on role), "Request deletion" and "Confirm deletion" (President / Auditor only, never the same person for both steps).

"Mark unavailable" (President only), with a clear visual toggle showing that the Vice-President temporarily has full approval powers.

Detailed features (more detail = better results)

Member directory: list by sub-family, member profile (name, calculated age, adult/child status, board role if any), combinable filters (name, sub-family, role, age range, account status).

Dues/contributions: campaign creation with title, type (annual/exceptional), separate adult/child amounts, start/end dates; workflow pending → approved/rejected with a rejection comment; payment tracking per sub-family (amount, date, method); automatic closing report generated and published at the end date (total collected, sub-families up to date, sub-families late).

Events: created by the Organization Secretary, upcoming/past status automatically calculated from the date (never manually edited), cancellation kept with an "cancelled" label (never deleted), automatic publication to public discussions.

Discussions: two completely separate feeds — public (whole family) and internal (Board only) — with no automatic bridge between them (an internal item must be manually reposted publicly if the Board decides to).

Archive: sub-tab of the Board section, read access restricted to Board members, adding documents based on role, deletion requiring transversal double approval (President + Auditor, never the same person for both steps).

Role pages: one page per Board office describing the role and dynamically showing the current office holder.

How it looks (plain terms)

Overall feel: warm, family-oriented, and reassuring — not a cold "corporate" tone despite the administrative side. It should feel like "home," not like management software.

Colors: a warm, earthy palette evoking family warmth — e.g. a main terracotta/ochre or soft burgundy tone, complemented by beige/cream backgrounds, with a touch of sage green or soft blue for accents (secondary buttons, status badges). Avoid harsh or overly "startup tech" colors (neon purple, aggressive gradients).

Layout: simple, airy structure, clear top navigation or sidebar with icons + labels (Home, Discussions, Members, Dues, Events, Board). Rounded cards with soft shadows rather than austere tables. Plenty of white space/breathing room, readable and warm typography (not overly technical).

Overall feel (again, in plain terms): should feel like a mix between a friendly community association site and a simple family messaging app — reassuring for less tech-savvy older family members, while staying clear and precise for Board roles that need precision (statuses, approvals, history).

The Board section can have a subtle visual marker (banner or icon) to clearly signal it's a restricted-access area, without breaking away from the overall warm identity of the site.

Backend features

User authentication

Email/phone + password authentication (no open sign-up).

Invitation system using a signed one-time token, 7-day expiration, regenerable.

Session management (JWT or server session) supporting multiple roles per user (Board role + sub-family head status can be combined).

Secure password reset flow.

Database

Relational database with core entities: members, sub_families, board_roles, invitations, documents, dues_campaigns, payments, events, event_rsvps, messages (with scope: public|board).

Key relationships: a member belongs to one sub-family; a member can hold at most one active Board role; a campaign has multiple payments (one per sub-family); a document is linked to an author and, optionally, to a deletion request/confirmation.

Fields that must always be computed, never stored as fixed values: adult/child status (derived from date of birth), upcoming/past status of an event (derived from the date).

File storage

Archive documents (meeting minutes, reports) stored in a secure file storage space (e.g. S3-compatible bucket), with metadata in the database (name, type, author, date, file link).

File access only via temporary signed URLs generated after verifying Board membership — never a permanent public direct link.

Security rules

Role-based access control (RBAC) enforced server-side for every endpoint, not just in the UI.

Strict rule: reading the Archive and internal Discussions is restricted to members currently holding an active Board role.

Document deletion: mandatory double approval, with server-side verification that the second approver is different from the first and holds one of the two authorized roles (President / Auditor).

Dues campaign approval: server-side role check (President, or Vice-President only if the "President unavailable" flag is active).

Invitations: one-time tokens, invalidated after activation or expiration, never reusable.

Audit logging of sensitive actions (document deletion, dues approval/rejection) for traceability.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ea0f311c-aac5-443e-8514-d2ce8f003386).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
