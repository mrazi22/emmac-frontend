// src/hooks/useBillingOrderDetails.ts
import { useMemo, useState } from "react";
import { OrdersAPI, type Order } from "../services/orders.api";
import { InvoicesAPI, type Invoice } from "../services/invoices.api";
import { PaymentMethodsAPI } from "../services/payment-methods.api";
import { TransactionsAPI } from "../services/transactions.api";
import { MpesaAPI } from "../services/mpesa.api";
import { genInvoiceNo, isLocked } from "../utils/billingOrders.helpers";
import type { BillingEncounter } from "../types/billingEncounter";

type AuthedUser = {
    id: string;
    username?: string;
    email?: string;
    first?: string;
    last?: string;
};

type IntentStatus = "Pending" | "Completed" | "Failed" | "Cancelled" | string;

export function useBillingOrderDetails(opts: {
    authUser?: AuthedUser | null;
    canInvoice: boolean;
    canTx: boolean;
    onReloadAll: () => Promise<void> | void;
}) {
    const { authUser, canInvoice, canTx, onReloadAll } = opts;

    const [open, setOpen] = useState(false);
    const [activeEncounter, setActiveEncounter] =
        useState<BillingEncounter | null>(null);

    const [err, setErr] = useState<string | null>(null);
    const [info, setInfo] = useState<string | null>(null);

    const [methods, setMethods] = useState<any[]>([]);
    const [methodId, setMethodId] = useState("");
    const [phone, setPhone] = useState("");

    // display-only (first patient invoice found)
    const [invoice, setInvoice] = useState<Invoice | null>(null);

    // visit-level mpesa intent
    const [intentId, setIntentId] = useState<string | null>(null);
    const [intentStatus, setIntentStatus] = useState<IntentStatus | null>(null);

    // manual mpesa fallback (intent-based)
    const [manualCode, setManualCode] = useState("");
    const [savingManual, setSavingManual] = useState(false);

    const [busy, setBusy] = useState(false);

    // ✅ derived amounts from encounter
    const patientAmount = useMemo(
        () => Number(activeEncounter?.patientPayable ?? 0) || 0,
        [activeEncounter]
    );

    const shaAmount = useMemo(
        () => Number(activeEncounter?.shaAmount ?? 0) || 0,
        [activeEncounter]
    );

    // ✅ insurance from encounter
    const insuranceStatus = String(
        activeEncounter?.insurance?.status || "not_required"
    );
    const insuranceRequired = !!activeEncounter?.insurance?.required;

    const insuranceBlocked =
        insuranceRequired &&
        ["pending", "rejected"].includes(insuranceStatus.toLowerCase());

    const insuranceOk = !insuranceRequired || insuranceStatus.toLowerCase() === "approved";

    // ✅ lock if ALL orders in encounter are locked
    const locked = useMemo(() => {
        const orders = (activeEncounter?.orders || []) as any[];
        if (!orders.length) return false;
        return orders.every((o) => isLocked(o));
    }, [activeEncounter]);

    const loadMethods = async () => {
        try {
            const data = await PaymentMethodsAPI.list();
            const arr = Array.isArray(data) ? data : [];
            setMethods(arr);
            if (!methodId && arr?.[0]?.id) setMethodId(arr[0].id);
        } catch {
            setMethods([]);
        }
    };

    const openEncounter = async (e: BillingEncounter) => {
        setErr(null);
        setInfo(null);

        setInvoice(null);

        setIntentId(null);
        setIntentStatus(null);

        setManualCode("");
        setSavingManual(false);

        setActiveEncounter(e);
        setOpen(true);

        // default phone from first order patient
        const first = (e.orders?.[0] as any) || null;
        setPhone(first?.visit?.patient?.phone || "");

        await loadMethods();

        // pre-load a display invoice (first patient invoice found)
        try {
            const firstOrder = (e.orders?.[0] as any) || null;
            if (firstOrder?.id) {
                const invs = await InvoicesAPI.listByOrder(firstOrder.id).catch(() => []);
                const patientInv = (invs || []).find((x: any) => {
                    const payer = String(x?.payer || "").toUpperCase();
                    return payer === "PATIENT";
                });
                if (patientInv?.id) setInvoice(patientInv);
            }
        } catch {
            // ignore
        }
    };

    const close = () => {
        setOpen(false);
        setActiveEncounter(null);

        setErr(null);
        setInfo(null);

        setInvoice(null);

        setIntentId(null);
        setIntentStatus(null);

        setManualCode("");
        setBusy(false);
        setSavingManual(false);
    };

    // ✅ refresh encounter orders
    const refreshActive = async () => {
        const orders = (activeEncounter?.orders || []) as any[];
        if (!orders.length) return;

        const refreshed: Order[] = [];
        for (const o of orders) {
            if (!o?.id) continue;
            const fresh = await OrdersAPI.getById(o.id).catch(() => null);
            if (fresh) refreshed.push(fresh);
        }

        setActiveEncounter((prev) => {
            if (!prev) return prev;
            return { ...(prev as any), orders: refreshed } as any;
        });
    };

    // ✅ after payment: mark encounter orders Completed
    const finalizeEncounterOrders = async () => {
        const orders = (activeEncounter?.orders || []) as any[];
        for (const o of orders) {
            if (!o?.id) continue;
            try {
                await OrdersAPI.update(o.id, { status: "Completed" });
            } catch {
                /* empty */
            }
        }
        await refreshActive();
        await onReloadAll();
    };

    /**
     * ✅ Sync invoices for ALL orders in this encounter
     * Preferred:
     *  - InvoicesAPI.syncByOrder(orderId)  -> POST /payment/invoices/order/:orderId/sync
     * Fallback:
     *  - InvoicesAPI.splitByOrder(orderId) -> POST /payment/invoices/order/:orderId/split
     * Legacy fallback:
     *  - OrdersAPI.createInvoices(orderId)
     *  - create minimal patient invoice if nothing else exists
     */
    const syncInvoices = async () => {
        if (!activeEncounter) return;
        if (locked) return setErr("This encounter is already completed/paid and cannot be billed again.");
        if (!insuranceOk) return setErr("Insurance must be approved by SHA before billing.");
        if (!canInvoice) return setErr("You don’t have permission to create invoices.");
        if (!authUser?.id) return setErr("Not logged in.");

        try {
            setBusy(true);
            setErr(null);
            setInfo(null);

            const orders = (activeEncounter.orders || []) as any[];
            if (!orders.length) return setErr("This encounter has no orders to bill.");

            for (const o of orders) {
                if (!o?.id) continue;

                // ✅ Preferred: /sync
                try {
                    await InvoicesAPI.syncByOrder(o.id);

                    continue;
                } catch {
                    // continue to fallback
                }

                // ✅ Fallback: /split
                try {
                    await InvoicesAPI.splitByOrder(o.id);

                    continue;
                } catch {
                    // continue to legacy fallback
                }

                // ✅ Legacy: order service creates invoices
                try {
                    await OrdersAPI.createInvoices(o.id, { created_by: authUser.id } as any);
                    continue;
                } catch {
                    // continue to minimal fallback
                }

                // ✅ Minimal fallback: ensure patient invoice exists
                const existingInvoices = await InvoicesAPI.listByOrder(o.id).catch(() => []);
                const existingPatient = (existingInvoices || []).find((x: any) => {
                    const payer = String(x?.payer || "").toUpperCase();
                    return payer === "PATIENT";
                });
                if (existingPatient?.id) continue;

                await InvoicesAPI.create({
                    order: o.id,
                    invoice_no: genInvoiceNo(),
                    status: "Pending",
                    total_amount: 0,
                    created_by: authUser.id,
                    payer: "PATIENT",
                });
            }

            // Set display invoice from first order
            const firstOrder = orders[0];
            if (firstOrder?.id) {
                const invs = await InvoicesAPI.listByOrder(firstOrder.id).catch(() => []);
                const patientInv = (invs || []).find(
                    (x: any) => String(x?.payer || "").toUpperCase() === "PATIENT"
                );
                if (patientInv?.id) setInvoice(patientInv);
            }

            setInfo("Invoices synced for this encounter.");
            await refreshActive();
            await onReloadAll();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to sync invoices");
        } finally {
            setBusy(false);
        }
    };

    /**
     * ✅ Cash (visit-level): backend allocates across ALL patient invoices under this visit
     * Uses TransactionsAPI.payVisit(visitId,...)
     */
    const payCash = async () => {
        if (!activeEncounter) return;
        if (locked) return setErr("This encounter is already completed/paid.");
        if (!insuranceOk) return setErr("Insurance must be approved before billing.");
        if (!canTx) return setErr("You don’t have permission to record payments.");
        if (!authUser?.id) return setErr("Not logged in.");
        if (!methodId) return setErr("Select a payment method first.");

        try {
            setBusy(true);
            setErr(null);
            setInfo(null);

            await TransactionsAPI.payVisit(activeEncounter.visitId, {
                method: methodId,
                amount: patientAmount,
                performed_by: authUser.id,
                status: "Success",
                payload: { channel: "cash" },
            });

            setInfo("Cash payment recorded.");
            await finalizeEncounterOrders();
            close();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to record cash payment");
        } finally {
            setBusy(false);
        }
    };

    const refreshIntentStatus = async () => {
        if (!intentId) return;
        try {
            const intent = await MpesaAPI.getIntentById(intentId);
            const s = String(intent?.status || "");
            setIntentStatus(s);
        } catch {
            // ignore
        }
    };

    /**
     * ✅ NEW: poll Mpesa intent (NOT transactions)
     */
    const waitForIntentResult = async (id: string) => {
        const started = Date.now();
        const timeoutMs = 90_000;

        while (Date.now() - started < timeoutMs) {
            const latest = await MpesaAPI.getIntentById(id).catch(() => null);
            const s = String(latest?.status || "").toLowerCase();

            setIntentId(id);
            setIntentStatus(latest?.status || null);

            if (["completed", "success", "paid"].includes(s)) {
                setInfo("Payment confirmed ✅");
                await finalizeEncounterOrders();
                close();
                return { ok: true };
            }

            if (["failed", "cancelled", "canceled", "reversed"].includes(s)) {
                setErr("Payment failed or was cancelled ❌");
                return { ok: false };
            }

            await new Promise((r) => setTimeout(r, 3000));
        }

        setErr("No confirmation yet. Click Refresh status to check again.");
        return { ok: false };
    };

    /**
     * ✅ Visit-level STK push:
     * - Calls MpesaAPI.visitStkPush(visitId,...)
     * - Stores intentId and begins polling intent status
     *
     * Requires backend routes:
     * POST /payment/mpesa/visit/:visitId/stk  -> { data: { intent_id, mpesa } }
     * GET  /payment/mpesa/intent/:id         -> returns intent row
     */
    const startVisitStk = async () => {
        if (!activeEncounter) return;
        if (locked) return setErr("This encounter is already completed/paid.");
        if (!insuranceOk) return setErr("Insurance must be approved by SHA before billing.");
        if (!canTx) return setErr("You don’t have permission to initiate payment.");
        if (!authUser?.id) return setErr("Not logged in.");
        if (!methodId) return setErr("Select a payment method first.");
        if (!phone.trim()) return setErr("Phone is required for STK push.");
        if (patientAmount <= 0) return setErr("Nothing to pay.");

        try {
            setBusy(true);
            setErr(null);
            setInfo(null);

            const res: any = await MpesaAPI.visitStkPush(activeEncounter.visitId, {
                phoneNumber: phone.trim(),
                amount: patientAmount,
                method: methodId,
            });

            const newIntentId =
                res?.data?.intent_id || res?.data?.intentId || res?.intent_id || res?.intentId;

            if (!newIntentId) {
                setErr("STK initiated but no intent id returned by backend.");
                return;
            }

            setIntentId(newIntentId);
            setIntentStatus("Pending");
            setInfo("STK push sent. Waiting for confirmation...");

            await waitForIntentResult(newIntentId);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to initiate STK push");
        } finally {
            setBusy(false);
        }
    };

    /**
     * ✅ Manual mpesa fallback for VISIT intent
     * Requires backend route:
     * POST /payment/mpesa/intent/:id/manual { mpesa_code }
     */
    const markIntentPaidManually = async () => {
        if (!activeEncounter) return;
        if (!intentId) return setErr("No payment intent found. Start STK push first.");
        if (!manualCode.trim()) return setErr("Enter Mpesa receipt code.");

        setSavingManual(true);
        try {
            await MpesaAPI.markIntentPaidManually(intentId, { mpesa_code: manualCode.trim() });
            setIntentStatus("Completed");
            setInfo("Payment recorded ✅");
            await finalizeEncounterOrders();
            close();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to record manual payment");
        } finally {
            setSavingManual(false);
        }
    };

    return {
        open,
        activeEncounter,

        err,
        info,

        methods,
        methodId,
        setMethodId,

        phone,
        setPhone,

        busy,

        locked,
        insuranceRequired,
        insuranceStatus,
        insuranceBlocked,
        insuranceOk,

        patientAmount,
        shaAmount,

        // display-only invoice (optional)
        invoice,

        // intent state
        intentId,
        intentStatus,
        refreshIntentStatus,

        // modal actions
        openEncounter,
        close,
        refreshActive,

        // actions
        syncInvoices,
        payCash,
        startVisitStk,

        // manual intent
        manualCode,
        setManualCode,
        savingManual,
        markIntentPaidManually,
    };
}
