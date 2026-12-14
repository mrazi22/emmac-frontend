// src/hooks/useBillingOrders.ts
import { useEffect, useMemo, useState } from "react";
import { OrdersAPI, type Order } from "../services/orders.api";
import { AdmissionsAPI, type Admission } from "../services/admissions.api";
import { isArchived } from "../utils/billingOrders.helpers";
import type { BillingEncounter } from "../types/billingEncounter";

// ✅ NEW: use shared helpers
import {
    calcOrderTotal,
    getPatientPayableAmount,
} from "../utils/billingOrders.helpers";

type InsStatus =
    | "not_required"
    | "pending"
    | "approved"
    | "rejected"
    | "claimed"
    | string;

const norm = (s: any): InsStatus => String(s || "not_required").toLowerCase();

/* ---------------- id helpers ---------------- */

function getVisitIdFromOrder(o: any) {
    return String(o?.visit?.id || "");
}

function getVisitIdFromAdmission(a: any) {
    return String(a?.note?.triage?.visit?.id || a?.order?.visit?.id || "");
}

/* ---------------- insurance helpers ---------------- */

function getOrderInsurance(o: any) {
    const ins = o?.insurance || null;
    const status = norm(ins?.status ?? o?.insurance_status);
    const required = ins?.required === true || !!o?.insurance_required;
    const provider = ins?.provider;
    const category = ins?.category;
    return { status, required, provider, category };
}

function getAdmissionInsurance(a: any) {
    const ins = a?.insurance || null;
    const status = norm(ins?.status);
    const required = ins?.required === true; // might be missing in some payloads
    const provider = ins?.provider;
    const category = ins?.category;
    return { status, required, provider, category };
}

/** Decide if something should be treated as insured */
function isInsuredFrom(ins: {
    status: InsStatus;
    required?: boolean;
    provider?: any;
    category?: any;
}) {
    const st = norm(ins.status);
    return (
        ins.required === true ||
        st !== "not_required" ||
        !!ins.provider ||
        !!ins.category
    );
}

/** Effective insurance status for billing: order wins; else admission by visit; else not_required */
function effectiveInsuranceStatus(
    order: any,
    admissionInsByVisit: Map<
        string,
        { status: InsStatus; required?: boolean; provider?: any; category?: any }
    >
) {
    const oIns = getOrderInsurance(order);
    const vid = getVisitIdFromOrder(order);
    const aIns = vid ? admissionInsByVisit.get(vid) : null;

    if (isInsuredFrom(oIns)) return norm(oIns.status);
    if (aIns && isInsuredFrom(aIns)) return norm(aIns.status);

    return "not_required";
}

/* ---------------- NEW: prefer provider/category & required from order/admission ---------------- */

// insurance status already computed in your code:
function getInsuranceFromOrderOrAdmission(
    o: any,
    admissionInsByVisit: Map<string, any>,
    effectiveStatusFn: (order: any, map: Map<string, any>) => string
) {
    const vid = String(o?.visit?.id || "");
    const st = effectiveStatusFn(o, admissionInsByVisit);

    // prefer provider/category from order first, else admission
    const oIns = o?.insurance || {};
    const aIns = vid ? admissionInsByVisit.get(vid) : null;

    const provider = oIns?.provider || aIns?.provider;
    const category = oIns?.category || aIns?.category;

    // required if order says required OR admission has anything insured-ish
    const required =
        oIns?.required === true ||
        (aIns &&
            (aIns?.required === true ||
                String(aIns?.status || "not_required").toLowerCase() !== "not_required" ||
                !!aIns?.provider ||
                !!aIns?.category));

    return { required: !!required, status: st, provider, category };
}

function groupOrdersToEncounters(
    orders: Order[],
    admissionInsByVisit: Map<string, any>,
    effectiveStatusFn: (order: any, map: Map<string, any>) => string
): BillingEncounter[] {
    const map = new Map<string, BillingEncounter>();

    // priority: pending > rejected > approved > claimed > not_required
    const rank = (s: string) => {
        const x = String(s || "not_required").toLowerCase();
        if (x === "pending") return 5;
        if (x === "rejected") return 4;
        if (x === "approved") return 3;
        if (x === "claimed") return 2;
        return 1; // not_required
    };

    for (const o of orders as any[]) {
        const visitId = String(o?.visit?.id || "");
        if (!visitId) continue;

        const visitNumber = String(o?.visit?.visit_number || "");
        const pno = String((o?.visit as any)?.patient?.patient_no || "");
        const pname = `${o?.visit?.patient?.first || ""} ${
            o?.visit?.patient?.last || ""
        }`.trim();

        const enc =
            map.get(visitId) ||
            ({
                visitId,
                visitNumber,
                patientNo: pno,
                patientName: pname,
                orders: [],
                ordersCount: 0,
                itemsCount: 0,
                insurance: { required: false, status: "not_required" },
                total: 0,
                shaAmount: 0,
                patientPayable: 0,
            } as any as BillingEncounter);

        enc.orders.push(o);
        enc.ordersCount += 1;
        enc.itemsCount += o?.items?.length || 0;

        // ✅ totals (shared helpers)
        const ot = calcOrderTotal(o);
        enc.total += ot;

        // ✅ patient payable (copay logic from helper)
        enc.patientPayable += getPatientPayableAmount(o as any);

        // ✅ SHA approved amount (if insured)
        const approved = Number((o as any)?.insurance?.amounts?.approved || 0) || 0;
        enc.shaAmount += approved;

        // ✅ encounter insurance = best/most relevant across orders (by rank)
        const current = String((enc as any)?.insurance?.status || "not_required").toLowerCase();
        const next = String(
            getInsuranceFromOrderOrAdmission(o, admissionInsByVisit, effectiveStatusFn).status
        ).toLowerCase();

        if (rank(next) > rank(current)) {
            const ins = getInsuranceFromOrderOrAdmission(o, admissionInsByVisit, effectiveStatusFn);
            (enc as any).insurance = {
                required: ins.required,
                status: ins.status,
                provider: ins.provider,
                category: ins.category,
            };
        } else {
            // still ensure required/provider/category filled in if missing
            const ins = getInsuranceFromOrderOrAdmission(o, admissionInsByVisit, effectiveStatusFn);
            (enc as any).insurance.required = (enc as any).insurance.required || ins.required;
            (enc as any).insurance.provider = (enc as any).insurance.provider || ins.provider;
            (enc as any).insurance.category = (enc as any).insurance.category || ins.category;
        }

        map.set(visitId, enc);
    }

    return Array.from(map.values()).sort(
        (a: any, b: any) => Number(b.visitNumber) - Number(a.visitNumber)
    );
}

/* ---------------- hook ---------------- */

export function useBillingOrders(enabled: boolean) {
    const [orders, setOrders] = useState<Order[]>([]);
    const [admissions, setAdmissions] = useState<Admission[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [q, setQ] = useState("");

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const [o, a] = await Promise.all([
                OrdersAPI.list().catch(() => [] as Order[]),
                AdmissionsAPI.list().catch(() => [] as Admission[]),
            ]);

            setOrders(Array.isArray(o) ? o : []);
            setAdmissions(Array.isArray(a) ? a : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load orders");
            setOrders([]);
            setAdmissions([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!enabled) return;
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled]);

    // ✅ map admission insurance by visit id (only active admissions)
    const admissionInsByVisit = useMemo(() => {
        const map = new Map<
            string,
            { status: InsStatus; required?: boolean; provider?: any; category?: any }
        >();

        for (const a of admissions as any[]) {
            const st = String(a?.status || "").toLowerCase();
            if (st === "discharged") continue;
            if (a?.archived === true) continue;

            const vid = getVisitIdFromAdmission(a);
            if (!vid) continue;

            const ins = getAdmissionInsurance(a);
            map.set(vid, ins);
        }
        return map;
    }, [admissions]);

    const activeOrders = useMemo(
        () => orders.filter((o) => !isArchived(o.status)),
        [orders]
    );

    const archivedOrders = useMemo(
        () => orders.filter((o) => isArchived(o.status)),
        [orders]
    );

    const archivedEncounters = useMemo(
        () => groupOrdersToEncounters(archivedOrders, admissionInsByVisit, effectiveInsuranceStatus),
        [archivedOrders, admissionInsByVisit]
    );


    const filtered = useMemo(() => {
        const s = q.trim().toLowerCase();
        if (!s) return activeOrders;

        return activeOrders.filter((o: any) => {
            const v = o.visit?.visit_number || "";
            const p = `${o.visit?.patient?.first || ""} ${
                o.visit?.patient?.last || ""
            }`.trim();
            const pno = (o.visit as any)?.patient?.patient_no || "";
            return (
                v.toLowerCase().includes(s) ||
                p.toLowerCase().includes(s) ||
                String(pno).toLowerCase().includes(s)
            );
        });
    }, [activeOrders, q]);

    // ✅ Replace your cashOrders/insuredOrders with encounters
    const encounters = useMemo(() => {
        return groupOrdersToEncounters(filtered, admissionInsByVisit, effectiveInsuranceStatus);
    }, [filtered, admissionInsByVisit]);

    const cashEncounters = useMemo(() => {
        return encounters.filter((e: any) => {
            const st = String(e.insurance?.status || "not_required").toLowerCase();
            return st === "not_required" || st === "rejected";
        });
    }, [encounters]);

    const insuredEncounters = useMemo(() => {
        return encounters.filter((e: any) => {
            const st = String(e.insurance?.status || "not_required").toLowerCase();
            return st === "pending" || st === "approved" || st === "claimed";
        });
    }, [encounters]);

    return {
        loading,
        err,
        q,
        setQ,
        reload: load,

        encounters,
        cashEncounters,
        insuredEncounters,

        archivedEncounters,

        // keep if you still need them elsewhere
        orders,
        admissions,
        archivedOrders,
    };
}
