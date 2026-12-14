export type PermissionKey =
    | "patients.registration.view"
    | "patients.registration.edit"
    | "visits.view"
    | "visits.create"
    | "visits.update"
    | "triage.view"
    | "triage.edit"
    | "billing.registration_fee.view"
    | "billing.registration_fee.collect"
    | "queue.view"
    | "queue.manage"
    | "tickets.view"
    | "tickets.create"
    | "tickets.update"
    | "tickets.pickup"
    | "transactions.view"
    | "transactions.update"
    | "notes.create"
    | "notes.view"
    | "orders.create"
    | "orders.view"
    | "billing.orders.view"
    | "billing.invoices.create"
    | "billing.transactions.create"
    | "catalog.view"
    | "catalog.create"
    | "catalog.edit"



    // ✅ Admin: Wards & Beds management
    | "wards.view"
    | "wards.create"
    | "wards.update"
    | "beds.view"
    | "beds.create"
    | "beds.update"

    // ✅ Admissions
    | "admissions.view"
    | "admissions.create"
    | "admissions.discharge"
    | "admissions.charges.view"
    | "admissions.charges.create"
    | "admissions.ledger.view"

    | "pharmacy.manage.view"
    | "pharmacy.manage.create_order"
    | "insurance.desk.view"
    | "insurance.desk.verify"
    | "insurance.desk.claim";




export const PERMISSIONS: Array<{
    group: string;
    key: PermissionKey;
    label: string;
    description?: string;
}> = [
    {
        group: "Patients",
        key: "patients.registration.view",
        label: "View patient registration",
        description: "Can view initial patient biodata/registration info.",
    },
    { group: "Patients", key: "patients.registration.edit", label: "Edit patient registration" },

    { group: "Visits", key: "visits.view", label: "View visits" },
    {
        group: "Visits",
        key: "visits.create",
        label: "Create visits",
        description: "Can create a visit after patient registration.",
    },
    {
        group: "Visits",
        key: "visits.update",
        label: "Update visit status",
        description: "Can change visit status (e.g. TRIAGED → IN_DOCTOR).",
    },

    { group: "Triage", key: "triage.view", label: "View triage" },
    { group: "Triage", key: "triage.edit", label: "Edit triage" },

    { group: "Billing", key: "billing.registration_fee.view", label: "View registration fee invoice" },
    { group: "Billing", key: "billing.registration_fee.collect", label: "Collect registration fee (M-Pesa)" },

    { group: "Queue", key: "queue.view", label: "View queue" },
    { group: "Queue", key: "queue.manage", label: "Manage queue (call/skip/serve)" },

    // ✅ Tickets (add these)
    {
        group: "Tickets",
        key: "tickets.view",
        label: "View tickets",
        description: "Can access the Tickets page and view ticket list/details.",
    },
    {
        group: "Tickets",
        key: "tickets.create",
        label: "Create tickets",
        description: "Can create a ticket from a TRIAGED visit.",
    },
    {
        group: "Tickets",
        key: "tickets.update",
        label: "Update tickets",
        description: "Can change ticket status (queued → started → completed).",
    },
    {
        group: "Transactions",
        key: "transactions.view",
        label: "View transactions",
        description: "Can view payment transactions and their statuses.",
    },
    {
        group: "Transactions",
        key: "transactions.update",
        label: "Update transactions",
        description: "Can update or reconcile transaction records.",
    },
    { group: "Tickets", key: "tickets.pickup", label: "Pick up ticket (assign to self)" },

    { group: "Clinical", key: "notes.create", label: "Create doctor notes (diagnosis)" },

    {
        group: "Clinical",
        key: "notes.view",
        label: "View doctor notes",
        description: "Can view clinical notes created by the logged-in doctor.",
    },

    { group: "Orders", key: "orders.view", label: "View orders" },
    { group: "Orders", key: "orders.create", label: "Create orders" },

    { group: "Billing", key: "billing.orders.view", label: "View orders for billing" },
    { group: "Billing", key: "billing.invoices.create", label: "Create invoices" },
    { group: "Billing", key: "billing.transactions.create", label: "Record transactions / initiate payment" },
    // ✅ Wards
    {
        group: "Wards",
        key: "wards.view",
        label: "View wards",
        description: "Can view list of wards and their configuration.",
    },
    {
        group: "Wards",
        key: "wards.create",
        label: "Create wards",
        description: "Can create wards and link them to a catalog item (ward charge).",
    },
    {
        group: "Wards",
        key: "wards.update",
        label: "Update wards",
        description: "Can edit ward details (name, active, linked catalog).",
    },

// ✅ Beds
    {
        group: "Beds",
        key: "beds.view",
        label: "View beds",
        description: "Can view all beds and their status (Available/Occupied/etc).",
    },
    {
        group: "Beds",
        key: "beds.create",
        label: "Create beds",
        description: "Can create beds under a ward.",
    },
    {
        group: "Beds",
        key: "beds.update",
        label: "Update beds",
        description: "Can update bed status and details.",
    },

// ✅ Admissions
    {
        group: "Admissions",
        key: "admissions.view",
        label: "View admissions",
        description: "Can view admitted patients and admission details.",
    },
    {
        group: "Admissions",
        key: "admissions.create",
        label: "Admit patient",
        description: "Can admit a patient to a ward and bed.",
    },
    {
        group: "Admissions",
        key: "admissions.discharge",
        label: "Discharge patient",
        description: "Can discharge an admitted patient and free the bed.",
    },

// ✅ Admission Charges
    {
        group: "Admissions",
        key: "admissions.charges.view",
        label: "View admission charges",
        description: "Can view charges recorded for an admission.",
    },
    {
        group: "Admissions",
        key: "admissions.charges.create",
        label: "Add admission charges",
        description: "Can add catalog items (drugs/procedures/bed/ward charges) to an admission.",
    },
    {
        group: "Admissions",
        key: "admissions.ledger.view",
        label: "View admission ledger",
        description:
            "Can view the admission ledger with daily charges and total bill for admitted patients.",
    },
    {
        group: "Pharmacy",
        key: "pharmacy.manage.view",
        label: "View pharmacy management",
        description: "Can access the Pharmacy page and view pharmacy catalog items.",
    },
    {
        group: "Pharmacy",
        key: "pharmacy.manage.create_order",
        label: "Create pharmacy orders",
        description: "Can create pharmacy billing orders for a visit and send them to billing.",
    },
    {
        group: "Insurance",
        key: "insurance.desk.view",
        label: "View insurance desk",
        description: "Can access Insurance Desk and view pending insured orders.",
    },
    {
        group: "Insurance",
        key: "insurance.desk.verify",
        label: "Verify insurance (approve/reject)",
        description: "Can approve/reject insured orders and set approved amounts.",
    },
    {
        group: "Insurance",
        key: "insurance.desk.claim",
        label: "Claim insurance",
        description: "Can mark approved insured orders as claimed after processing.",
    },
    {
        group: "catalog",
        key: "catalog.view",
        label: "view catalog",
        description: "can view catalog.",
    },
    {
        group: "catalog",
        key: "catalog.create",
        label: "create catalog",
        description: "can create  catalog items.",
    },
    {
        group: "catalog",
        key: "catalog.edit",
        label: "edit catalog",
        description: "can edit  catalog items.",
    }







];
