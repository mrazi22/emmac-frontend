export type CatalogCategory =
    | "registration_fee"

    // inpatient / bed-day style
    | "ward_charge"
    | "bed_charge"
    | "nursing_charge"
    | "icu_charge"

    // pharmacy / supplies (stock)
    | "pharmacy_drug"
    | "pharmacy_supply"
    | "pharmacy_internal"

    // procedures / services (non-stock)
    | "procedure"
    | "injection"
    | "dressing"
    | "suturing"
    | "theatre"
    | "anaesthesia"
    | "physiotherapy"

    // lab / diagnostics (non-stock)
    | "lab_test"
    | "imaging"

    // other
    | "other"
    | string;

export type CatalogItem = {
    id: string;
    code: string;
    name: string;
    category: CatalogCategory;
    unit_price: string; // backend returns "100.00"
    active: boolean;

    // ✅ stock items => number, service items => null
    quantity: number | null;

    created_at: string;
    updated_at: string;
};

export type CreateCatalogReq = {
    code: string;
    name: string;
    category: CatalogCategory;
    unit_price: number;
    active: boolean;

    // ✅ optional: omit for service items
    quantity?: number | null;
};

export type UpdateCatalogReq = Partial<CreateCatalogReq>;
