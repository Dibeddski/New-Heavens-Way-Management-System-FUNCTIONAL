# NHWMS follow-up feature audit

Basis: the issues reported from the user's prototype testing, checked against the NEW Figma page and the supplied frontend/backend source.

## Figma frames checked

- `Login - Forgot Password` — `744:697`
- `Dashboard - Record Payment Lookup` — `738:2520`
- `PAF 5 - Review & Confirm` — `722:1084`
- `Clients Page` — `675:139`
- `PAF 1 / registration drawer` — `687:677`

## Follow-up fixes

| Reported issue | Updated implementation | Notes / boundary |
|---|---|---|
| Login has no Password Reset | Added a Reset Password view with username and registered mobile-number inputs, Request Password Reset and Back to Sign In. Added `POST /api/auth/password-reset-request`; matching requests are written to the existing audit log. | The Figma recovery screen says to confirm the recovery channel before enabling delivery. No SMS/email provider or reset-code workflow is configured, so the system does not claim that a message was sent. The request is queued for administrator follow-up only. |
| Dashboard has no Record Payment quick access | Added Record Payment to Dashboard Quick Access. Overdue-card Record Payment opens the same modal and preselects the linked transaction. | The overdue-card shortcut is now connected to payment entry; Call/Remind remain device links. |
| Clients page has no Registration column beside Civil Status | Added the Registration column immediately after Civil Status, with Complete / Incomplete states. Incomplete records show Resume. | Status is inferred from a non-deleted plot-linked transaction, which is the closest existing persisted indicator in the current schema. Resume opens the PAF at Transaction Setup (Step 2). |
| Clients page says Add Client | Replaced the action label with Register Client. It opens the shared Purchase Application Form. | Same PAF entry point is used from Dashboard Quick Access. |
| PAF title says Procedural Action Form | Corrected the title to Purchase Application Form (PAF). | Matches the Figma title. |
| PAF ends with Registration Complete instead of final review | Replaced the completion placeholder with a fifth Review step. It fetches the created transaction and shows Client & Plot, Payment Summary, discount/interest disclosures, payment term, terms-to-confirm notice, Back, Preview Agreement and disabled Confirm after approval. | Interest method/rate and final figures remain pending because the tracker has unresolved business-rule questions. Confirm remains disabled as in the Figma screen; no unapproved financial terms are invented. |
| Record Payment should open a modal and link to General / Plot transaction | Added the Dashboard Record Payment modal. Search supports PR, SI, transaction ID, plot reference and client name; selection previews the linked client, transaction and outstanding balance. Save posts to the selected `transaction_id`. | Lookup searches the existing `transactions` ledger and left-joins plots, so plot-linked records and transactions without a plot reference can be selected. Backend locks the transaction row, rejects overpayment, inserts the payment, updates the remaining balance/status, updates plot status when fully paid, and writes the audit record within a database transaction. Existing Client Profile Cash payment remains compatible. |

## Validation performed

- Frontend TypeScript project check: **passed** (`node node_modules/typescript/bin/tsc -b`).
- ESLint on the new Record Payment modal and Login page: **passed**.
- Backend JavaScript syntax checks: **passed** (`node --check` for every backend `.js` file).
- Production Vite bundle: **not verified in this Linux environment**. The uploaded `node_modules` contains the Windows Rolldown native binding and lacks `@rolldown/binding-linux-x64-gnu`. On the Windows/XAMPP machine, install dependencies in the frontend folder with `npm ci`, then run `npm run build`.
- Live database / browser integration: **not run** because this environment cannot connect to the user's local XAMPP MySQL server.

## Database note

The earlier migration `backend/migrations/20261203_nhwms_done_ui_fields.sql` is included for project history. The user has already imported it successfully into `nhwms_db` (phpMyAdmin confirmed two queries executed). **Do not import it again.** The follow-up changes in this audit add no new database migration; they reuse the current `transactions`, `payments`, `employee` and `audit_logs` tables.

## First run on the XAMPP machine

1. Keep the already-updated `nhwms_db` database; do not recreate it.
2. Copy `backend/.env.example` to `backend/.env`, and verify `DB_NAME=nhwms_db` matches the local phpMyAdmin database. Keep the actual `.env` private. Use your real MySQL password if you have set one, and replace `JWT_SECRET` with a random secret.
3. In a terminal, run `cd backend`, `npm install`, then `npm start`.
4. In another terminal, run `cd frontend`, `npm ci`, then `npm run dev`.
5. Test a known client using a PR/SI search before recording a real payment. Use a non-production/test transaction while validating payment posting.
