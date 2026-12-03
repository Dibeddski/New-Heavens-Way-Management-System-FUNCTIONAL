# NHWMS UI revision notes

This archive includes the earlier tracker-based UI revision work plus the follow-up fixes requested after prototype testing. The changes are limited to frontend features with matching Figma screens and the API behavior required to make the Dashboard payment lookup usable.

## Follow-up fixes

- Login now has a Reset Password view with username and registered mobile-number fields. Matching requests are recorded in the audit log for administrator follow-up. No automated SMS/email is sent because the approved recovery channel is not configured.
- Dashboard Quick Access includes Record Payment. Overdue-account Record Payment opens the same modal and preselects the linked transaction.
- Clients list now includes a Registration column after Civil Status; incomplete records can resume the PAF at Transaction Setup. The toolbar action is labeled Register Client.
- PAF heading is Purchase Application Form (PAF), and the last step is a Review & Confirm summary instead of a generic Registration Complete message.
- Record Payment modal searches PR, SI, transaction ID, plot reference or client name, previews the selected balance, and records the payment against that transaction. The backend updates the existing ledger and audit log transactionally.

## Existing revised areas retained

Dashboard overdue-account presentation and inventory metrics; Plot Inventory legend/selected details/mobile sheet; revised PAF contact/co-purchaser fields; Client Profile balance/empty states; account password guidance; and shared validation/loading/error states.

## Database and environment

- The user already applied `backend/migrations/20261203_nhwms_done_ui_fields.sql` to `nhwms_db`; do not run it again.
- No new schema migration is required for the follow-up fixes.
- Copy `backend/.env.example` to `backend/.env` and keep the actual `.env` local and private. The example is aligned to the user's XAMPP database name (`nhwms_db`).
- `node_modules`, local `.env` files and build output are excluded from the handoff ZIP.

For the full feature-by-feature verification and known limitations, see `NHWMS_FOLLOWUP_FEATURE_AUDIT.md`.
