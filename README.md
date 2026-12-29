# Insight HR

Insight is a runnable HR SaaS MVP for small teams. It uses Next.js App Router, TypeScript, React, Lucide icons, Inter and Plus Jakarta Sans. The light dashboard and public site follow the supplied Insight reference. All demo people, activity and company details are fictional. Demo portraits come from [Random User](https://randomuser.me/photos) and are only used as sample avatars. Replace or license sample content before a public release.

## Open the preview

- [Public site](http://127.0.0.1:3210/) with pricing, product features, an interactive dashboard preview and an employee import template
- [Demo workspace](http://127.0.0.1:3210/demo) with 128 active employees. Use the account menu to reset the demo.
- [Create a workspace](http://127.0.0.1:3210/signup) with a 14-day Scale trial, or [log in](http://127.0.0.1:3210/login)

The preview listens on the local machine. Use test information. Links generated on localhost work on that machine only. Open an invitation in a separate browser profile to try an employee account while staying signed in as the owner. There is no shared default password.

## Run locally

Use Node.js 24 and npm. On Windows, extract the source and double-click **Start Insight.cmd**. The launcher installs packages and builds the app if needed. It keeps the preview running until you stop the terminal. Alternatively, from the project directory run the following commands.

```sh
npm ci
npm run build
npm run start -- -p 3210
```

Use `npm run dev` for development on port 3000. Rebuild after changing source before running the production server. Do not run dev and production servers from the same build directory simultaneously.

## Try a complete HR workflow

1. Create a company. Open Employees to add people or import the [CSV template](public/employees.csv). The first sheet of an XLSX workbook can use the same headers. Import up to 500 records at once. Use ISO dates. A matching email with a balance replaces its annual allowance. Requests already recorded still count against it.
2. Give someone the Manager role. Assign direct reports using the Reports to field. Create an invitation for an employee. Use the single-use link within three days. Employees can join without choosing a password, then set one in My account. If they have no password after logging out, an administrator can issue a new invitation. Once a password exists, new invitations are blocked.
3. Set policies and holidays, then submit a leave request. Pending and approved days count toward the calendar-year allowance. Weekends and matching holidays are excluded. A manager can review a direct report. Only owners can approve their own requests. Dates and attendance use UTC.
4. Start an onboarding or offboarding checklist. Each item has an assignee and a due date. Archive the employee separately at the end of offboarding.
5. Add an employee agreement with the acknowledgment template, select a recipient and request a typed signature. The signature and timestamp are recorded with the document. Original binary attachments remain unchanged. Each file is limited to 5 MB and downloads require an authenticated, authorized session.
6. Clock in and out, track goals, review reports, export CSVs or download the owner-only workspace JSON with files. Use Ctrl+K or Command+K to search.
7. Under My account, enable optional two-step verification after setting a password. Store the one-time recovery code separately. Using it disables the factor. There is no automated password reset or identity recovery service in this build.

## Recruiting and interview communication

Open [Recruiting](http://127.0.0.1:3210/demo/recruiting) for the sample pipeline. Owners and admins manage hiring. Other employees see their assigned interviews, the associated candidate name and role, and their own feedback. CVs, candidate email addresses, recruiter notes and the SMS center stay restricted to owners and admins.

1. Open **Jobs & keywords** and create an opening. Enter required and preferred skill terms as comma-separated phrases. Existing applications update when you change the terms. Close a job to stop new applications.
2. Open **Candidates** and choose **Add candidate**. Upload a text-based PDF, DOCX or TXT up to 5 MB, or paste the CV. Check the extracted text before saving. The system accepts up to 50,000 characters and reads PDFs up to 40 pages. Scans need OCR or manual transcription. Files are parsed in the browser. The server stores original attachments privately by workspace.
3. Filter applications by job, stage or all required terms. Select any matched keyword to see it highlighted in the CV. Matches use case-insensitive, whole-term text with flexible whitespace. This does not evaluate skill level or recognize synonyms. Use role-related terms and review the full application. Only a human moves the candidate to Shortlisted, Offer, Hired or Declined.
4. Add employees under **Interviewers**. Record a mobile number with its country code only when needed. Verify each interviewer's permission before enabling SMS. Uncheck the preference to stop new sends. Pausing an interviewer prevents new assignments.
5. Choose **Schedule** or open **Interviews**. Select a candidate, a round, the start time in UTC, duration, a location or call link, and up to eight panel members. Availability reflects interview bookings and approved leave in Insight. External calendars are not checked. Download an ICS event to add it to a calendar. Re-export it after a schedule change.
6. Use **Update status** for confirmations, rescheduling, completion, cancellations and no-shows. Saving posts an in-app notification to each panel member. Removed interviewers get a removal notice. Assigned interviewers can add feedback. The app refreshes when you return to its tab and periodically while open.
7. Use **Write SMS** beside an interview. Select one panel member and edit a status, reminder or feedback template, or compose your own. Save for later or review the exact recipient and text before explicitly sending. Repeat for additional recipients. **SMS center** keeps drafts and submission history. Status changes never automatically send paid texts.

### SMS configuration

Demo sends are always simulated. Real sends require a private workspace, a Twilio account with a usable sender and explicit server configuration. The workspace ID appears in the unconfigured SMS center. Set the four SMS variables from `.env.example` on the server and restart it. Only the workspace matching INSIGHT_SMS_ORG may send using that configuration. Use your own provider account and confirm consent, local requirements and messaging permissions before enabling live traffic. Do not put credentials in frontend code or source control.

Messages are submitted through the [Twilio Messages API](https://www.twilio.com/docs/messaging/api/message-resource). Select **Check delivery** to refresh an accepted message using its provider ID. A queued or sent state does not establish delivery. If submission is uncertain, check the provider logs before manually creating another message. There are no automatic retries. A changed interview or phone number requires another draft review. The server also checks opt-in, roster membership, prior submission and an hourly cap of 100 submissions per workspace.

This build covers individual outbound SMS and in-app notifications. It has no inbound SMS inbox, automatic opt-out synchronization or timed SMS campaigns. Record opt-outs in the roster. Review applicant data retention, deletion and attachment scanning before collecting real CVs.

### Recruiting checks

Run `npm test` for server checks, including isolation and mock Twilio responses. Run `npm run test:recruiting` with the local preview already running on port 3210 for the desktop and mobile recruiting workflow. This test uses a fresh demo session and simulates SMS. No real recipient is contacted.


## Storage, configuration and operations

SQLite is the default. The database lives in `.data/insight.sqlite` unless INSIGHT_DATA is set in the process environment. Keep this directory private and persistent. The source archive excludes all databases, secrets, dependencies and compiled files.

- Run `npm run backup` for an online SQLite backup with an integrity check. It writes to `.data/backups` or the backups subfolder of INSIGHT_DATA. The backup script reads the shell environment directly. Schedule it outside the app if needed. To try a restore, stop the server, use a fresh data directory, copy the backup file there as `insight.sqlite`, point INSIGHT_DATA to that directory, then restart and verify the records. Keep the previous directory until verification is complete.
- To use PostgreSQL, set DATABASE_URL before starting the app. A new database starts empty. Schema creation runs on first use and requires schema privileges. Use a non-superuser role without BYPASSRLS. Organization state is stored in one transactional JSON record per workspace, with a separate attachment table. PostgreSQL row policies apply to the organization and file tables. Session, account, invitation and authenticator lookups use application checks. Use PostgreSQL-native backups for that configuration.
- Copy the optional settings in `.env.example` to `.env.local` as needed. For a hosted deployment, APP_URL must match the HTTPS origin and the reverse proxy must preserve the host header. Use durable storage and a Node runtime. Static hosting cannot run the backend.
- Resend uses MAIL_FROM and RESEND_API_KEY for invitations, leave updates, checklist starts and document notifications. Without a provider, private links and in-app updates still work. Task and expiry reminders are computed in the app. Scheduled email digests are not included.
- Stripe Checkout, the billing portal and verified webhook handling use STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. Configure the portal and send `invoice.paid` and `customer.subscription.deleted` events to `/api/stripe`. Start with test credentials. Real checkout uses the active non-contractor count at checkout. The quoted subscription amount is fixed until the subscription is changed. Automated recurring seat reconciliation, proration, tax setup and failed-payment recovery still need implementation for live sales. Demo invoices never move money.
- The HR assistant searches company text documents and personal leave balances. It quotes matching passages with their source and logs questions and results. It does not extract text from uploaded binary files. A local model can optionally rank candidate passages via INSIGHT_LOCAL_MODEL and a compatible local chat endpoint at 127.0.0.1 port 11434. Demo mode uses text matching. The server does not send HR data to a cloud AI service.

## Verification

```sh
npm run check
npm test
npm run build
npm run test:browser
```

The browser suite requires Google Chrome. It starts a separate localhost server and writes test data and screenshots to a new temporary directory. It checks signup, employee invitations, mobile leave approval, onboarding, document signing, import and export, attendance, performance, policy retrieval, sample billing, search and page widths. Server tests use temporary SQLite databases. They cover tenant and role boundaries, sessions, invitation reuse, archival, leave, signatures, import rollback, plan limits and two-step verification.

## Release boundaries

This is a local MVP. Live email, Stripe, PostgreSQL and optional local model services require separate configuration and verification. Before processing real employee information, review identity verification and account recovery, storage encryption, rate limits, attachment scanning, backup rotation and recovery, accessibility, data retention and regional privacy and employment requirements. The platform has no claimed security or legal certification.

Later roadmap work includes full review cycles, advanced workflows, generative writing, enterprise SSO, Slack and Teams, payroll-provider connectors and dedicated legal pages. Payroll processing and tax filing are outside this app. The public site omits unverified customer logos and testimonials.

