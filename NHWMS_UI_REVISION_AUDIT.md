# NHWMS UI revision audit

Basis: `NHWMS_UIUX_Revision_Tracker_Updated.xlsx`, rows with Status = `Done`, checked against the supplied frontend/backend source and the Figma design screens. Only Done items with a corresponding frontend design were included in this source update.

| Tracker ID | Done revision | Result in updated source | Notes |
|---|---|---|---|
| P0-05 | Civil Status must start empty | Implemented | PAF and co-purchaser Civil Status controls begin at `Select Status`; no silent `Single` value. |
| P1-01 | Overdue Accounts at top, sorted by overdue days, severity colors | Implemented | Dashboard section precedes overview content; backend sorts descending by overdue days; cards use graduated severity. |
| P1-02 | Overdue cards show plot ID, overdue days, amount, actions, no nested scroll | Implemented as prototype actions | Cards show plot, days and amount. Call/Remind use device links; Record Payment navigates to the client profile and does not post a payment, consistent with the tracker note that these are prototype controls. |
| P1-03 | Dashboard inventory breakdown | Implemented | Dashboard shows Total, Available, Occupied and Reserved from the API. |
| P1-06 | Activity icons, actor names, year in date, no truncation | Implemented | API joins employee names; UI uses action-specific icons, full date and wrapping text. |
| P1-07 | Useful calendar / spell out INT and DUE | Implemented | Calendar heading is `Operations & Dues`; legend labels use `Interments` and `Dues`. |
| P1-10 | Rename map to Plot Inventory, keep schematic grid | Implemented | Plot screen title and schematic block/lot grid updated. |
| P1-11 | Plot legend and non-color status symbols | Implemented | Available, Occupied and Reserved have distinct symbols in both legend and tiles. |
| P1-12 | Distinct Not in inventory treatment | Implemented | Missing inventory cells use a dashed neutral treatment and dash symbol, and cannot be selected. |
| P1-13 | Page title, desktop detail panel, mobile bottom sheet | Implemented | Selected plot opens the right detail panel on desktop and a bottom sheet with backdrop on mobile. |
| P1-16 | Remove All Sections filter | Implemented | Plot Inventory retains block/type filtering and has no All Sections control. |
| P1-19 | One Register Client flow reused from Clients list | Implemented | Dashboard Quick Access and Clients page Add Client open the same PAF flow. |
| P1-20 | Carry selected plot transaction into Steps 3–4 | Implemented | Transaction submit returns transaction and plot IDs; contact/co-purchaser steps receive the created transaction. |
| P1-22 | Co-purchaser details and minimal emergency-contact fields | Implemented; migration required | Co-purchaser captures relationship, birthdate, civil status and address. Emergency contact captures first/last name, relationship and phone. New co-purchaser columns are in the migration. |
| P1-23 | Optional middle name and No middle name option | Implemented | Active PAF, co-purchaser and edit-client forms include optional middle name / No middle name controls. |
| P1-24 | Prepared By once, default logged-in user, carry forward | Implemented | PAF Step 1 initializes Prepared By from the signed-in employee; transaction step receives a read-only carried-forward name. |
| P1-25 | Street/house number, ZIP, birthdate year navigation guidance | Implemented; migration required | Client and co-purchaser forms include street/house number and ZIP; date controls include year-first guidance. |
| P1-30 | Replace Total Paid with Balance Due and next due date | Implemented | Client Profile header shows Balance Due and next due information. |
| P1-31 | Edit, add actions, birthdate on profile | Implemented | Edit Client, co-purchaser/contact/document add actions and birthdate are present. |
| P1-32 | Improve empty states and add actions | Implemented | Empty co-purchaser/contact/document cards use clear copy and visible add/upload actions. |
| P1-34 | Confirm/show password, 12-character minimum, first-login guidance | Implemented | Frontend and create/update API enforce 12 characters; confirmation and visibility controls remain; guidance is displayed. |
| P1-37 | Clear placeholders and required markers | Implemented | Account form uses instructional placeholders and visible required markers. |
| P1-38 | Remove Staff/Admin login selector | Implemented | Login submits username/password only; backend returns role from the matched employee record. |
| P2-04 | First/last name only; Logout separate from Account | Implemented | Login identity uses first and last name; Logout remains a separate sidebar action. |
| P2-05 | Designed validation, connection, double-booked plot and loading states | Implemented for active flows | Required-field validation, plot-unavailable conflict feedback, loading skeleton and network retry states are present. Actual duplicate-client detection and duplicate Block/Lot enforcement remain outside scope because their functional tracker items are still In progress. |

## Validation

- Frontend TypeScript project check: **passed** (`tsc -b --pretty false`).
- Backend JavaScript syntax checks: **passed** (`node --check` for every backend `.js` file).
- Production Vite bundle: **not verified** in this environment. The supplied `node_modules` lacks `@rolldown/binding-linux-x64-gnu` and instead contains a platform-specific Windows binding. Run `npm ci` on the target OS, then `npm run build`.
- Database integration: **not verified**; the project was not connected to a live MySQL database. Review and apply `backend/migrations/20261203_nhwms_done_ui_fields.sql` once before using the added address/co-purchaser fields. Confirm none of those columns already exist before applying it.
- Full ESLint run: not used as a release gate; the supplied project currently reports a large number of existing rule violations.

## Deliberately not implemented

Features whose tracker status is In progress or Blocked were not added as completed functionality. Examples include live payment posting and receipt generation, actual duplicate-client and duplicate Block/Lot enforcement, finalized PAF interest calculations, and the functional manager-format report export.
