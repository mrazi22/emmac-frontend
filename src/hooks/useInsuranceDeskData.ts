// src/pages/app/insurance/hooks/useInsuranceDeskData.ts

import { useCallback, useEffect, useState } from "react";
import { OrdersAPI, type Order } from "../services/orders.api";
import { AdmissionsAPI, type Admission } from "../services/admissions.api";
import { InvoicesAPI, type Invoice } from "../services/invoices.api";

export function useInsuranceDeskData(canView: boolean) {
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [orders, setOrders] = useState<Order[]>([]);
    const [admissions, setAdmissions] = useState<Admission[]>([]);
    const [invoices, setInvoices] = useState<Invoice[]>([]);

    const loadAll = useCallback(async () => {
        setErr(null);
        setLoading(true);
        try {
            const [o, a, inv] = await Promise.all([
                OrdersAPI.list().catch(() => [] as Order[]),
                AdmissionsAPI.list().catch(() => [] as Admission[]),
                InvoicesAPI.list().catch(() => [] as Invoice[]),
            ]);

            setOrders(Array.isArray(o) ? o : []);
            setAdmissions(Array.isArray(a) ? a : []);
            setInvoices(Array.isArray(inv) ? inv : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load Insurance Desk data.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (canView) loadAll();
    }, [canView, loadAll]);

    return { loading, err, setErr, orders, admissions, invoices, loadAll };
}
