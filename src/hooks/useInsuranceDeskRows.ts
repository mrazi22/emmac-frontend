// src/pages/app/insurance/hooks/useInsuranceDeskRows.ts

import { useMemo } from "react";
import type { Order } from "../services/orders.api";
import type { Admission } from "../services/admissions.api";
import type { Invoice } from "../services/invoices.api";
import {
    buildSplitInvoicesMap,
    calcOrderTotal,
    type EncounterRow,
    getAdmissionInsurance,
    getOrderInsurance,
    getVisitFromAdmission,
    getVisitIdFromAdmission,
    getVisitIdFromOrder,
    isCompletedOrder,
    patientLabelFromVisit,
    patientNoFromVisit,
} from "../utils/insurance.helpers";

export function useInsuranceDeskRows(orders: Order[], admissions: Admission[], invoices: Invoice[]) {
    const splitInvoicesMap = useMemo(() => buildSplitInvoicesMap(invoices), [invoices]);

    // ✅ orders for a visit (exclude completed/paid)
    const ordersByVisit = useMemo(() => {
        const map = new Map<string, Order[]>();
        for (const o of orders) {
            const vid = getVisitIdFromOrder(o);
            if (!vid) continue;
            if (isCompletedOrder(o)) continue;
            const arr = map.get(vid) || [];
            arr.push(o);
            map.set(vid, arr);
        }
        return map;
    }, [orders]);

    // ✅ single helper: build rows by insurance status
    const buildRowsByStatus = useMemo(() => {
        return (wanted: string) => {
            const rows: EncounterRow[] = [];
            const want = String(wanted || "").toLowerCase();

            // Orders
            for (const o of orders) {
                const ins = getOrderInsurance(o as any);
                if (!ins.required) continue;

                // ✅ hide completed/paid
                if (isCompletedOrder(o as any)) continue;

                const st = String(ins.status || "").toLowerCase();
                if (st !== want) continue;

                const total = calcOrderTotal(o);
                const approved = Number(ins?.amounts?.approved ?? 0);
                const balance = Math.max(0, total - approved);

                const split = splitInvoicesMap.get(o.id);
                const hasSplit = !!(split?.patient && split?.sha);

                rows.push({
                    kind: "ORDER",
                    id: o.id,
                    order: o,
                    visitId: getVisitIdFromOrder(o),
                    patientLabel: patientLabelFromVisit((o as any)?.visit),
                    patientNo: patientNoFromVisit((o as any)?.visit),
                    status: st,
                    total,
                    approved,
                    balance,
                    canCreateSplit: st === "approved",
                    hasSplitInvoices: hasSplit,
                });
            }

            // Admissions
            for (const a of admissions) {
                const ins = getAdmissionInsurance(a as any);
                if (!ins.required) continue;

                const st = String(ins.status || "").toLowerCase();
                if (st !== want) continue;

                const visit = getVisitFromAdmission(a as any);
                const visitId = getVisitIdFromAdmission(a as any);
                const visitOrders = visitId ? ordersByVisit.get(visitId) || [] : [];
                const computedTotal = visitOrders.reduce((sum, o) => sum + calcOrderTotal(o), 0);

                const approved = Number((ins as any)?.amounts?.approved ?? 0);
                const balance = Math.max(0, computedTotal - approved);

                rows.push({
                    kind: "ADMISSION",
                    id: a.id,
                    admission: a,
                    visitId,
                    patientLabel: patientLabelFromVisit(visit),
                    patientNo: patientNoFromVisit(visit),
                    status: st,
                    total: computedTotal,
                    approved,
                    balance,
                    canCreateSplit: false,
                    hasSplitInvoices: false,
                });
            }

            return rows;
        };
    }, [orders, admissions, splitInvoicesMap, ordersByVisit]);

    const pendingRows = useMemo(() => buildRowsByStatus("pending"), [buildRowsByStatus]);
    const approvedRows = useMemo(() => buildRowsByStatus("approved"), [buildRowsByStatus]);
    const rejectedRows = useMemo(() => buildRowsByStatus("rejected"), [buildRowsByStatus]);
    const claimedRows = useMemo(() => buildRowsByStatus("claimed"), [buildRowsByStatus]);

    return { splitInvoicesMap, ordersByVisit, pendingRows, approvedRows, rejectedRows, claimedRows };
}
