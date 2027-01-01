# Clinic profile integration

## Implemented in this change

- Centralized the supplied clinic identity, doctors, services and branch details in `src/content/clinic-profile.ts`.
- Added the clinic team and location section to the public homepage.
- Replaced the generic two-item services showcase with the supplied treatment catalogue.
- Updated homepage metadata, clinic contact email, appointment policy and 25-year trust statement.
- Added doctor and branch selectors to the prescription workspace.
- Added patient address capture and display on the prescription.
- Added migration 007 to persist patient address and prescription doctor/branch snapshots in Supabase.
- Updated the prescription cloud sync mapper to read and write those fields.

## Contact data requiring confirmation before public promotion

The source material contains inconsistent or incomplete branch details. This implementation keeps the supplied values visible but explicitly labels incomplete information rather than inventing it:

- Dapoli: uses the newer number `02356 282846`; confirm this replaces the earlier `02355 253787`.
- Goa: the supplied locations are Candolim and Arpora, but the phone string is ambiguous and needs confirmation.
- Sangli: phone is supplied, address is missing.
- Mumbai: address and phone are missing.
- Chiplun: landline, mobile and fax are supplied; confirm the fax value.
- Islampur: address and mobile are supplied.

Please confirm each branch's exact address, phone, appointment availability and which doctors practise there before treating this data as the final public directory.

## Clinical and data safeguards

- The treatment catalogue is descriptive website content. The prescription checklist inserts clinician-selected treatment labels into the existing diagnosis/procedure field; it does not recommend or auto-select treatment.
- Doctor qualification strings are transcribed from the supplied material; validate spelling, credential formatting and registration details with the clinic before publication.
- Registration numbers were not supplied and remain blank. Do not infer or fabricate them.
- Existing prescription records without doctor/branch snapshots continue to use the existing clinic settings fallback.
- Apply `db/migrations/007_prescription_clinician_branch.sql` to the target Supabase database before relying on cloud persistence of the new fields.
- The migration is additive and idempotent. The smoke test checks that all three columns exist.

## Not included

- Appointment number: the current patient/prescription model does not have a dedicated appointment-number field.
- Appointment booking or calendar availability: the supplied appointment rule is displayed as guidance only.
- A before/after patient image: no clinic-owned, consent-cleared image was supplied. Do not use an identifiable patient image without documented permission.
- Verified maps pins and opening hours for every branch.
