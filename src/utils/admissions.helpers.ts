// src/pages/app/admissions/utils/admissions.helpers.ts
import type { Order } from "../services/orders.api.ts";
import type { Admission } from "../services/admissions.api";

export const fullName = (p?: any) => [p?.first, p?.last].filter(Boolean).join(" ") || "-";

export const isDischarged = (a: any) => String(a?.status || "").toLowerCase() === "discharged";

export const pickOrderForVisit = (orders: Order[], visitId: string) => {
    const forVisit = (orders || []).filter((o) => o?.visit?.id === visitId);

    // prefer doctor-created clinical orders first (exclude Registration)
    const clinical = forVisit.filter(
        (o) => String(o?.order_type || "").toLowerCase() !== "registration"
    );

    const arr = clinical.length ? clinical : forVisit;

    arr.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return arr[0] || null; // latest
};

export const filterAdmissions = (arr: Admission[], query: string) => {
    const s = query.trim().toLowerCase();
    if (!s) return arr;

    return arr.filter((a: any) => {
        const v = a?.note?.triage?.visit;
        const p = v?.patient;

        const vno = String(v?.visit_number || "");
        const name = `${p?.first || ""} ${p?.last || ""}`.trim();
        const pno = String(p?.patient_no || "");
        const phone = String(p?.phone || "");
        const ward = String(a?.ward?.name || "");
        const bed = String(a?.bed?.number || "");

        return (
            vno.toLowerCase().includes(s) ||
            name.toLowerCase().includes(s) ||
            pno.toLowerCase().includes(s) ||
            phone.toLowerCase().includes(s) ||
            ward.toLowerCase().includes(s) ||
            bed.toLowerCase().includes(s)
        );
    });
};
