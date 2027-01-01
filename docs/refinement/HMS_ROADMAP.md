# HMS roadmap (nothing here is implemented)

A modular monolith on PostgreSQL is appropriate; microservices are not justified.

Reusable domains: Organization, Facility, Staff (unify `clinic_members` and `clinic_employees`), Patient, ClinicalEncounter, Prescription, Appointment, Invoice/Payment, Asset, InventoryItem. Keep dental charting and procedures in dental-specific tables referencing an encounter.

Sequence, each depending on the previous:
1. Conflict-safe sync (O2, O3) and a real patient identifier with merge and edit.
2. Organization → Facility → membership, with an explicit active-facility choice and RLS keyed on it.
3. ClinicalEncounter linking patient, clinician and prescription (additive column, backfill).
4. Appointments, then billing.
5. Inventory and pharmacy, laboratory, radiology; patient portal with its own auth and consent design.
6. Inpatient and bed management only if a facility needs it.
