import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";

import { useAuth } from "../../contexts/AuthContext";

import { VisitsAPI, type Visit } from "../../services/visits.api";
import { CatalogAPI } from "../../services/catalog.api";
import type { CatalogItem } from "../../types/catalog";

import { MpesaAPI } from "../../services/mpesa.api";
import { OrdersAPI, type Order } from "../../services/orders.api";
import { InvoicesAPI, type Invoice } from "../../services/invoices.api";
import { TransactionsAPI } from "../../services/transactions.api";
import type { PaymentTransaction as Transaction } from "../../services/transactions.api";

import { PaymentMethodsAPI } from "../../services/payment-methods.api.ts";
import type { PaymentMethod } from "../../types/payment";

/* ---------------- helpers ---------------- */

function useQuery() {
    const { search } = useLocation();
    return useMemo(() => new URLSearchParams(search), [search]);
}

const norm = (s: any) => String(s || "").trim().toLowerCase();

const moneyToNumber = (s: string) => {
    const n = Number(String(s).trim());
    return Number.isFinite(n) ? n : NaN;
};

export default function BillingRegistrationPage() {
    const nav = useNavigate();
    const q = useQuery();
    const { auth } = useAuth();

    const perms = auth?.user?.permissions || {};
    const canView =
        !!perms["billing.registration_fee.view"] ||
        !!perms["billing.registration_fee.collect"];
    const canCollect = !!perms["billing.registration_fee.collect"];

    // visit selection
    const initialVisitId = q.get("visit") || "";
    const [visitId, setVisitId] = useState<string>(initialVisitId);
    const [pendingVisits, setPendingVisits] = useState<Visit[]>([]);
    const [visit, setVisit] = useState<Visit | null>(null);

    // registration fee catalog item
    const [regItem, setRegItem] = useState<CatalogItem | null>(null);

    // methods (no user select)
    const [methods, setMethods] = useState<PaymentMethod[]>([]);
    const mpesaMethod = useMemo(
        () => methods.find((m: any) => norm(m?.gateway?.code) === "mpesa" || norm(m?.name).includes("mpesa")),
        [methods]
    );
    const cashMethod = useMemo(
        () => methods.find((m: any) => norm(m?.gateway?.code) === "cash" || norm(m?.name).includes("cash")),
        [methods]
    );

    // inputs
    const [amount, setAmount] = useState<string>("");
    const [phone, setPhone] = useState<string>("");

    // flow state
    const [order, setOrder] = useState<Order | null>(null);
    const [invoice, setInvoice] = useState<Invoice | null>(null);
    const [tx, setTx] = useState<Transaction | null>(null);
    const [txId, setTxId] = useState<string | null>(null);

    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<string | null>(null);
    const [err, setErr] = useState<string | null>(null);

    /* ---------------- load reg fee item ---------------- */

    const loadRegFeeItem = async () => {
        try {
            const item = await CatalogAPI.getByCode("REG-FEE");
            setRegItem(item);
            if (!amount) setAmount(String(parseFloat(item.unit_price)));
        } catch {
            setErr("Registration fee item (REG-FEE) not found. Contact admin.");
            setRegItem(null);
        }
    };

    useEffect(() => {
        loadRegFeeItem();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    /* ---------------- load pending visits ---------------- */

    const loadPendingVisits = async () => {
        try {
            const all = (await (VisitsAPI as any).list?.().catch(() => [])) as Visit[];

            const pending = (Array.isArray(all) ? all : []).filter(
                (v: any) => norm(v?.status) === "pending_reg_fee"
            );

            pending.sort((a: any, b: any) => {
                const ta = new Date(a?.created_at || a?.createdAt || 0).getTime();
                const tb = new Date(b?.created_at || b?.createdAt || 0).getTime();
                return tb - ta;
            });

            setPendingVisits(pending);

            if (!visitId && pending?.[0]?.id) setVisitId(String(pending[0].id));
        } catch {
            setPendingVisits([]);
        }
    };

    useEffect(() => {
        if (!canView) return;
        loadPendingVisits();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    /* ---------------- load methods ---------------- */

    const loadMethods = async () => {
        try {
            const list = await PaymentMethodsAPI.list();
            const enabled = (Array.isArray(list) ? list : []).filter(
                (m: any) => m?.is_enabled === true || m?.enabled === true
            );
            setMethods(enabled);
        } catch {
            setMethods([]);
        }
    };

    useEffect(() => {
        if (!canView) return;
        loadMethods();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    /* ---------------- load selected visit + reset flow ---------------- */

    const resetFlow = () => {
        setOrder(null);
        setInvoice(null);
        setTx(null);
        setTxId(null);
        setMsg(null);
        setErr(null);
    };

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            if (!visitId) throw new Error("Select a visit to bill.");

            const v = await VisitsAPI.getById(visitId);
            setVisit(v);

            resetFlow();

            // ensure regItem exists
            let itemForDefaults = regItem;
            if (!itemForDefaults) {
                const item = await CatalogAPI.getByCode("REG-FEE");
                setRegItem(item);
                itemForDefaults = item;
            }

            if (itemForDefaults && !amount) {
                setAmount(String(parseFloat(itemForDefaults.unit_price)));
            }

            setPhone(v?.patient?.phone || "");
        } catch (e: any) {
            setErr(e?.message || e?.response?.data?.message || "Failed to load billing data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (canView && visitId) load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView, visitId]);

    /* ---------------- finalize helpers ---------------- */

    const finalizeRegistrationAfterPayment = async () => {
        if (invoice?.id) {
            try {
                const inv = await InvoicesAPI.update(invoice.id, { status: "Paid" as any });
                setInvoice(inv);
            } catch {}
        }

        if (order?.id) {
            try {
                const o = await OrdersAPI.update(order.id, { status: "Completed" });
                setOrder(o);
            } catch {}
        }
    };

    const waitForPaymentResult = async (transactionId: string) => {
        const started = Date.now();
        const timeoutMs = 90_000;
        const intervalMs = 3_000;

        setMsg("STK push sent. Waiting for confirmation...");

        while (Date.now() - started < timeoutMs) {
            const latest = await TransactionsAPI.getById(transactionId);
            setTx(latest);

            const s = norm(latest?.status);

            if (["success", "completed", "paid"].includes(s)) {
                setMsg("Payment received ✅ Finalizing registration...");

                await finalizeRegistrationAfterPayment();

                try {
                    await VisitsAPI.update(visitId, { status: "REGISTERED" as any });
                } catch {}

                setMsg("Payment received ✅ Registration completed. Visit activated.");
                nav("/app/visits", { replace: true });
                return;
            }

            if (["failed", "cancelled", "canceled"].includes(s)) {
                setErr("Payment failed or was cancelled ❌");
                return;
            }

            await new Promise((r) => setTimeout(r, intervalMs));
        }

        setErr("No confirmation yet. Click Refresh to check again.");
    };

    /* ---------------- step 1: create order ---------------- */

    const createRegistrationOrder = async () => {
        setErr(null);
        setMsg(null);

        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!visitId || !regItem) return setErr("Missing visit or registration fee item.");

        const amt = moneyToNumber(amount);
        if (!Number.isFinite(amt) || amt <= 0) return setErr("Enter a valid amount.");

        setBusy(true);
        try {
            setMsg("Creating registration order...");

            const o = await OrdersAPI.create({
                visit: visitId,
                created_by: auth.user.id,
                order_type: "procedure",
                status: "Draft",
                items: [{ id: regItem.id, units: 1, selling_price: amt }],
                notes: "Registration fee",
            });

            setOrder(o);
            setMsg("Registration order created.");
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to create order");
        } finally {
            setBusy(false);
        }
    };

    /* ---------------- step 2: create invoice ---------------- */

    const createInvoiceForOrder = async () => {
        setErr(null);
        setMsg(null);

        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!order) return setErr("Create the registration order first.");

        const amt = moneyToNumber(amount);
        if (!Number.isFinite(amt) || amt <= 0) return setErr("Enter a valid amount.");

        setBusy(true);
        try {
            setMsg("Creating invoice...");

            const inv = await InvoicesAPI.create({
                order: order.id,
                invoice_no: String(Math.floor(100000 + Math.random() * 900000)),
                status: "Pending",
                total_amount: amt,
                created_by: auth.user.id,
            });

            setInvoice(inv);
            setMsg("Invoice created.");
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to create invoice");
        } finally {
            setBusy(false);
        }
    };

    /* ---------------- step 3: create transaction (auto-choose mpesa) ---------------- */

    const createTransaction = async () => {
        setErr(null);
        setMsg(null);

        if (!canCollect) return setErr("You don't have permission to collect registration fee.");
        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!invoice) return setErr("Create invoice first.");
        if (txId) return setErr("Transaction already created. Proceed to payment step.");

        // we always create tx using MPESA method (even if user later records cash)
        if (!mpesaMethod?.id) return setErr("Mpesa payment method not configured.");

        const amt = moneyToNumber(amount);
        if (!Number.isFinite(amt) || amt <= 0) return setErr("Enter a valid amount.");

        setBusy(true);
        try {
            setMsg("Creating transaction...");

            const trx = await TransactionsAPI.create({
                invoice: invoice.id,
                method: mpesaMethod.id,
                amount: amt,
                phone: phone.trim() || undefined,
                status: "Pending",
                performed_by: auth.user.id,
                payload: {},
            });

            setTx(trx);
            setTxId(trx.id);

            setMsg("Transaction created. Proceed to payment.");
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to create transaction");
        } finally {
            setBusy(false);
        }
    };

    /* ---------------- step 4A: STK push ---------------- */

    const stkPush = async () => {
        setErr(null);
        setMsg(null);

        if (!canCollect) return setErr("You don't have permission to collect registration fee.");
        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!invoice) return setErr("Create invoice first.");
        if (!txId) return setErr("Create transaction first.");
        if (!phone.trim()) return setErr("Enter a phone number.");

        const amt = moneyToNumber(amount);
        if (!Number.isFinite(amt) || amt <= 0) return setErr("Enter a valid amount.");

        setBusy(true);
        try {
            setMsg("Sending STK push...");

            await MpesaAPI.stkPush({
                transaction: txId,
                phoneNumber: phone.trim(),
            });

            await waitForPaymentResult(txId);
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "STK push failed");
        } finally {
            setBusy(false);
        }
    };

    /* ---------------- step 4B: record cash payment ---------------- */

    const recordCashPayment = async () => {
        setErr(null);
        setMsg(null);

        if (!canCollect) return setErr("You don't have permission to collect registration fee.");
        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!invoice) return setErr("Create invoice first.");
        if (!txId) return setErr("Create transaction first.");

        setBusy(true);
        try {
            setMsg("Recording cash payment...");

            // mark tx paid/completed (use what your backend expects)
            try {
                const updated = await TransactionsAPI.update(txId, {
                    status: "Paid" as any,
                    payload: { channel: "cash" } as any,
                } as any);
                setTx(updated as any);
            } catch {}

            await finalizeRegistrationAfterPayment();

            try {
                await VisitsAPI.update(visitId, { status: "REGISTERED" as any });
            } catch {}

            setMsg("Cash received ✅ Registration completed. Visit activated.");
            nav("/app/visits", { replace: true });
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to record cash payment");
        } finally {
            setBusy(false);
        }
    };

    /* ---------------- manual confirm (kept) ---------------- */

    const confirmPaymentAndUnlockVisit = async () => {
        setErr(null);
        setMsg(null);

        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!visit) return setErr("No visit loaded.");

        setBusy(true);
        try {
            if (invoice?.id) {
                try {
                    setMsg("Checking invoice status...");
                    const latestInv = await InvoicesAPI.getById(invoice.id);
                    setInvoice(latestInv);
                } catch {}
            }

            await finalizeRegistrationAfterPayment();
            await VisitsAPI.update(visit.id, { status: "REGISTERED" as any });

            setMsg("Visit activated ✅ You can now triage.");
            nav("/app/visits", { replace: true });
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to activate visit");
        } finally {
            setBusy(false);
        }
    };

    /* ---------------- render ---------------- */

    if (!canView) {
        return (
            <Card>
                <div className="text-sm text-gray-600">You don’t have access to billing.</div>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <div className="text-xl font-semibold text-wa-dark">Registration Fee Billing</div>
                <div className="text-xs text-gray-500">
                    Collect registration fee to unlock a pending visit.
                </div>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}
            {msg && <div className="text-sm text-gray-600">{msg}</div>}

            <Card>
                <div className="flex items-center justify-between gap-2">
                    <div className="w-full">
                        <div className="text-sm font-semibold text-gray-800">Select pending visit</div>

                        <div className="mt-2 flex flex-col md:flex-row gap-2 md:items-center">
                            <select
                                className="h-10 w-full md:w-[520px] rounded-xl border border-gray-200 px-3 text-sm bg-white"
                                value={visitId}
                                onChange={(e) => setVisitId(e.target.value)}
                                disabled={busy}
                            >
                                <option value="">Select visit…</option>
                                {pendingVisits.map((v: any) => (
                                    <option key={v.id} value={v.id}>
                                        {v.visit_number} — {v.patient?.first} {v.patient?.last} (
                                        {v.patient?.phone || "no phone"})
                                    </option>
                                ))}
                            </select>

                            <Button variant="ghost" onClick={loadPendingVisits} disabled={busy}>
                                Refresh pending list
                            </Button>
                        </div>

                        <div className="text-[11px] text-gray-500 mt-2">
                            Only visits with status <b>PENDING_REG_FEE</b> appear here.
                        </div>

                        <div className="text-[11px] text-gray-500 mt-1">
                            Methods detected:{" "}
                            <b>{mpesaMethod?.id ? "Mpesa ✅" : "Mpesa ❌"}</b> •{" "}
                            <b>{cashMethod?.id ? "Cash ✅" : "Cash ❌"}</b>
                        </div>
                    </div>

                    <Button variant="ghost" onClick={load} disabled={loading || busy || !visitId}>
                        {loading ? "Refreshing..." : "Refresh visit"}
                    </Button>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                        <div className="text-xs text-gray-600 mb-1">Registration item</div>
                        <div className="text-sm">
                            {regItem ? `${regItem.code} — ${regItem.name}` : "Not loaded"}
                        </div>
                    </div>

                    <div>
                        <div className="text-xs text-gray-600 mb-1">Amount (KES)</div>
                        <Input
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="e.g. 200"
                            disabled={busy}
                        />
                    </div>

                    <div>
                        <div className="text-xs text-gray-600 mb-1">Phone (for STK Push)</div>
                        <Input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="2547..."
                            disabled={busy}
                        />
                        <div className="text-[11px] text-gray-400 mt-1">
                            Tip: Leave blank if paying by cash.
                        </div>
                    </div>
                </div>

                {/* ✅ Step buttons (PaymentSection-style: no method select) */}
                <div className="mt-6 flex flex-wrap items-center gap-2">
                    <Button
                        onClick={createRegistrationOrder}
                        disabled={busy || !regItem || !!order || !visitId}
                    >
                        {order ? "Order created" : "1) Create Order"}
                    </Button>

                    <Button onClick={createInvoiceForOrder} disabled={busy || !order || !!invoice}>
                        {invoice ? "Invoice created" : "2) Create Invoice"}
                    </Button>

                    <Button onClick={createTransaction} disabled={busy || !invoice || !!txId || !canCollect}>
                        {txId ? "Transaction created" : "3) Create Transaction"}
                    </Button>
                </div>

                {/* ✅ Finalize: show BOTH options like PaymentSection */}
                <div className="mt-4">
                    <div className="text-xs text-gray-600 mb-2">4) Finalize payment</div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button onClick={stkPush} disabled={busy || !txId || !canCollect || !mpesaMethod?.id}>
                            STK Push
                        </Button>

                        <Button onClick={recordCashPayment} disabled={busy || !txId || !canCollect}>
                            Record Cash Payment
                        </Button>

                        <Button
                            variant="ghost"
                            onClick={confirmPaymentAndUnlockVisit}
                            disabled={busy || !visit}
                        >
                            Confirm payment → Activate visit
                        </Button>
                    </div>

                    {!mpesaMethod?.id && (
                        <div className="text-[11px] text-wa-red mt-2">
                            Mpesa method not configured — STK Push disabled.
                        </div>
                    )}
                </div>

                <div className="mt-4 text-xs text-gray-500 space-y-1">
                    <div>
                        Order: {order?.id || "—"} {order?.status ? `(${order.status})` : ""}
                    </div>
                    <div>
                        Invoice: {invoice?.id ? `${invoice.invoice_no} (${invoice.status})` : "—"}
                    </div>
                    <div>
                        Transaction: {txId ? `${txId} (${tx?.status || "—"})` : "—"}
                    </div>
                </div>
            </Card>

            <Card>
                <div className="text-sm font-semibold text-gray-800">Important gating</div>
                <div className="text-sm text-gray-600 mt-2">
                    Triage and ticket creation should be blocked when visit status is{" "}
                    <span className="font-semibold">PENDING_REG_FEE</span>.
                </div>
            </Card>
        </div>
    );
}
