import type { Order } from "../services/orders.api.ts";

export const ARCHIVED_STATUSES = ["Completed", "Paid", "Cancelled"] as const;

export const isArchived = (status?: any) =>
    ARCHIVED_STATUSES.includes(String(status || "") as any);

export const money = (n: any) => `KES ${Number(n || 0).toLocaleString()}`;

export const fullName = (u?: any) =>
    u?.username || u?.email || [u?.first, u?.last].filter(Boolean).join(" ") || "-";

export const calcOrderTotal = (o?: Order | null) =>
    (o?.items || []).reduce(
        (sum, it) => sum + (Number(it.selling_price) || 0) * (Number(it.units) || 0),
        0
    );

export const insuranceRequired = (o?: any) => !!o?.insurance?.required;

export const insuranceStatus = (o?: any) => String(o?.insurance?.status || "").toLowerCase();

export const isInsuranceApproved = (o?: any) =>
    !insuranceRequired(o) || insuranceStatus(o) === "approved";

/** Patient payable:
 * - cash: full order total
 * - insured: insurance.amounts.patient_balance (fallback to full total)
 */
export const getPatientPayableAmount = (o?: any) => {
    const total = calcOrderTotal(o);
    if (!insuranceRequired(o)) return total;

    const pb = Number(o?.insurance?.amounts?.patient_balance);
    return Number.isFinite(pb) ? pb : total;
};

export const isLocked = (o?: Order | null) => isArchived(o?.status);

export const genInvoiceNo = () => String(Math.floor(100000 + Math.random() * 900000));
