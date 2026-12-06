# Prime Casa CRM modules (Next.js App Router)

## Install
Copy into your project (keep the paths, or adjust the imports):

    lib/crm-store.js            state, rules, storage adapter, stats
    components/crm/*.jsx        Dashboard, LeadsView, FollowUps, LeadDialog
    app/crm/page.jsx + crm.css  example page wiring everything together

The files import from `@/lib/crm-store`. Next.js sets up the `@/` alias by default.
Open `/crm` and it works with no other dependencies.

## Database and authentication

The app uses Prisma with PostgreSQL. Apply the committed migrations with `npm run db:migrate`.
The MVP schema includes Admin/Manager/Agent roles, manager-to-agent team links, lead
activities, follow-ups, tags, and optional property interest. Existing lead stages and
phone uniqueness are retained for compatibility while API validation is expanded.
Leads can be imported from CSV or the first worksheet of an XLSX workbook (up to 2 MB
and 2000 rows); header columns may include `name`, `phone`, `project`, `budget`, and `source`.

Public registration is limited to creating the first Admin account. After that, an
administrator must create team accounts. Set `JWT_SECRET` to a unique random value of
at least 32 bytes; set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` before running
`npm run db:seed`. The seed script does not use a built-in password.

### Password reset email

The login page's reset flow uses Resend. Verify a sender domain in Resend, then set:

- `RESEND_API_KEY`: Resend API key (keep private)
- `RESET_EMAIL_FROM`: sender using the verified domain, e.g. `PrimeCasa CRM <no-reply@example.com>`
- `APP_URL`: canonical site origin, e.g. `https://crm.example.com` (local: `http://localhost:3002`)

Set these in Vercel Environment Variables for Production (and Preview if required), then
redeploy. Apply the password-reset database migration before deploying the new app:

    npx prisma migrate deploy

Reset links are one-time, expire after 60 minutes, and are stored only as SHA-256 hashes.
Requests are limited to three per account in a 15-minute window. A successful reset
invalidates the user's existing sessions.

### Phone OTP sign-in

Phone sign-in sends codes through the Fast2SMS Quick SMS (`bulkV2`, route `q`) endpoint.
Add `FAST2SMS_API_KEY` to `.env` locally and to Vercel Environment Variables. No OTP
template ID is used; confirm that this route is enabled and permitted for your Fast2SMS
account and intended message use.

Fast2SMS OTP delivery is for Indian mobile numbers. Enter a number in E.164 format
(for example `+919876543210`) or a 10-digit Indian mobile number; the app stores it with
the `+91` country code. For a seeded admin, set `SEED_ADMIN_PHONE` in the same format
before running `npm run db:seed`. Existing accounts need a unique Indian phone number
saved to use OTP sign-in; password sign-in remains available.

Before deploying, apply the OTP challenge migration:

    npx prisma migrate deploy

Codes are generated with a cryptographic random generator, stored as keyed hashes, expire
after five minutes, and are one-use with a five-attempt limit. Requests have a 30-second
resend cooldown, plus per-number limits of three requests per 15 minutes and ten per day.

## Connect your database
All data goes through `storage` in `lib/crm-store.js`. Replace its two methods:

    async load() { return (await fetch('/api/crm')).json(); }
    async save(data) { await fetch('/api/crm', { method: 'PUT', body: JSON.stringify(data) }); }

Then add `app/api/crm/route.js` with GET and PUT handlers that read and write
your DB, and check the user's session there. For a multi-user team, move to
per-action endpoints (POST /api/leads, PATCH /api/leads/:id) so two people
editing at once don't overwrite each other.

## Rules built in
- Logging a "Connected" call moves a New lead to Contacted
- "Not interested" marks the lead Lost
- "Callback requested" sets the next follow-up to tomorrow if empty
- Changing the site visit date resets the visited flag

## Not included yet
Site visits, Properties, Team and Reports screens. They read the same
`useCRM()` data (visits, properties, agents, call logs), so they plug in the same way.
