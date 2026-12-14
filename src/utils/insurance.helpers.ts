// src/pages/app/insurance/utils/insurance.helpers.ts
import type { Order } from "../services/orders.api";
import type { Admission } from "../services/admissions.api";
import type { Invoice } from "../services/invoices.api";

/* ---------------- helpers ---------------- */

export const lower = (v: any) => String(v ?? "").toLowerCase();
export const money = (n: any) => `KES ${Number(n || 0).toLocaleString()}`;

export type TabKey = "PENDING" | "APPROVED" | "REJECTED" | "CLAIMED" | "CLAIMS";

export type EncounterRow =
    | {
    kind: "ORDER";
    id: string;
    order: Order;
    visitId: string;
    patientLabel: string;
    patientNo: string;
    status: string;
    total: number;
    approved: number;
    balance: number;
    canCreateSplit: boolean;
    hasSplitInvoices: boolean;
}
    | {
    kind: "ADMISSION";
    id: string;
    admission: Admission;
    visitId: string;
    patientLabel: string;
    patientNo: string;
    status: string;
    total: number;
    approved: number;
    balance: number;
    canCreateSplit: boolean;
    hasSplitInvoices: boolean;
};

export function badgeTone(status: string) {
    const s = lower(status);
    const base = "text-xs px-2 py-1 rounded-full border";
    const ok = "bg-green-50 border-green-100 text-green-700";
    const warn = "bg-yellow-50 border-yellow-100 text-yellow-800";
    const bad = "bg-red-50 border-red-100 text-red-700";
    const info = "bg-blue-50 border-blue-100 text-blue-700";
    const neutral = "bg-gray-50 border-gray-100 text-gray-600";
    const cls =
        s === "approved"
            ? ok
            : s === "pending"
                ? warn
                : s === "rejected"
                    ? bad
                    : s === "claimed"
                        ? info
                        : neutral;
    return { base, cls, label: (s || "unknown").toUpperCase() };
}

export const isCompletedOrder = (o: any) => {
    const st = lower(o?.status);
    return st === "completed" || st === "paid";
};

export const calcOrderTotal = (o?: Order | null) =>
    (o?.items || []).reduce(
        (sum, it: any) => sum + (Number(it.selling_price) || 0) * (Number(it.units) || 0),
        0
    );

export function getVisitIdFromOrder(o: any) {
    return String(o?.visit?.id || "");
}

export function getVisitFromAdmission(a: any) {
    return a?.note?.triage?.visit || a?.order?.visit || null;
}

export function getVisitIdFromAdmission(a: any) {
    return String(a?.note?.triage?.visit?.id || a?.order?.visit?.id || "");
}

export function patientLabelFromVisit(v: any) {
    const p = v?.patient || {};
    return `${p?.first || ""} ${p?.last || ""}`.trim() || "-";
}

export function patientNoFromVisit(v: any) {
    return String(v?.patient?.patient_no || v?.patient?.patientNo || "-");
}

/** ✅ robust insured detection for orders */
export function getOrderInsurance(o: any) {
    const ins = o?.insurance || null;
    const status = String(ins?.status ?? o?.insurance_status ?? "not_required");
    const st = lower(status);

    const required =
        ins?.required === true ||
        o?.insurance_required === true ||
        st !== "not_required" ||
        !!ins?.provider ||
        !!ins?.category;

    const amounts = ins?.amounts || o?.insurance_amounts || null;

    return { required, status, provider: ins?.provider, amounts };
}

/** ✅ robust insured detection for admissions */
export function getAdmissionInsurance(a: any) {
    const ins = a?.insurance || null;
    const status = String(ins?.status ?? "not_required");
    const st = lower(status);

    const required =
        ins?.required === true ||
        st !== "not_required" ||
        !!ins?.provider ||
        !!ins?.category;

    const provider = ins?.provider;
    const amounts = (ins as any)?.amounts || null;

    return { required, status, provider, amounts };
}

/* ---------------- EncounterRow status/amount helpers (bulletproof) ---------------- */

export function getEncounterStatus(r?: EncounterRow | null) {
    if (!r) return "";
    // Prefer row.status (your builder sets it), but fall back safely
    const direct = lower((r as any)?.status);
    if (direct) return direct;

    if (r.kind === "ORDER") {
        const ins = getOrderInsurance((r as any)?.order);
        return lower(ins.status);
    }

    const ins = getAdmissionInsurance((r as any)?.admission);
    return lower(ins.status);
}

export function getEncounterApproved(r?: EncounterRow | null) {
    if (!r) return 0;

    // Prefer computed row.approved
    const direct = Number((r as any)?.approved);
    if (Number.isFinite(direct) && direct > 0) return direct;

    if (r.kind === "ORDER") {
        const ins = getOrderInsurance((r as any)?.order);
        const n = Number((ins as any)?.amounts?.approved ?? 0);
        return Number.isFinite(n) ? n : 0;
    }

    const ins = getAdmissionInsurance((r as any)?.admission);
    const n = Number((ins as any)?.amounts?.approved ?? 0);
    return Number.isFinite(n) ? n : 0;
}

export function isClaimedEncounter(r?: EncounterRow | null) {
    return getEncounterStatus(r) === "claimed";
}

export function isApprovedEncounter(r?: EncounterRow | null) {
    return getEncounterStatus(r) === "approved";
}

/** Map orderId -> {patient:true, sha:true} for split invoice existence */
export function buildSplitInvoicesMap(invoices: Invoice[]) {
    const map = new Map<string, { patient: boolean; sha: boolean }>();
    for (const inv of invoices) {
        const orderId = (inv as any)?.order?.id;
        if (!orderId) continue;
        const payer = String((inv as any)?.payer || "").toUpperCase();
        const prev = map.get(orderId) || { patient: false, sha: false };
        if (payer === "PATIENT") prev.patient = true;
        if (payer === "SHA") prev.sha = true;
        map.set(orderId, prev);
    }
    return map;
}
