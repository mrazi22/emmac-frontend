import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useAuth } from "../../contexts/AuthContext";

import { NotesAPI, type ClinicalNote } from "../../services/notes.api";
import { AdmissionsAPI, type Admission } from "../../services/admissions.api";
import { ChargesAPI, type Charge } from "../../services/charges.api";
import { CatalogAPI } from "../../services/catalog.api";
import type { CatalogItem } from "../../types/catalog";

import { OrdersAPI, type Order } from "../../services/orders.api";
import { InvoicesAPI, type Invoice } from "../../services/invoices.api";
import { TransactionsAPI, type PaymentTransaction } from "../../services/transactions.api";
import { PaymentMethodsAPI } from "../../services/payment-methods.api.ts";
import type { PaymentMethod } from "../../types/payment";
import { MpesaAPI } from "../../services/mpesa.api";

const genInvoiceNo = () => String(Math.floor(100000 + Math.random() * 900000));
const fullName = (p?: any) => [p?.first, p?.last].filter(Boolean).join(" ") || "-";

export default function AdmissionChargesPage() {
    const { auth } = useAuth();

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [message, setMessage] = useState<string | null>(null);
    const [err, setErr] = useState<string | null>(null);

    // ✅ NEW: notes are the primary selector
    const [notes, setNotes] = useState<ClinicalNote[]>([]);
    const [selectedNoteId, setSelectedNoteId] = useState("");

    // still keep admissions for resolving note -> admission
    const [admissions, setAdmissions] = useState<Admission[]>([]);
    const [charges, setCharges] = useState<Charge[]>([]);
    const [catalog, setCatalog] = useState<CatalogItem[]>([]);

    // payment methods
    const [methods, setMethods] = useState<PaymentMethod[]>([]);
    const [methodId, setMethodId] = useState("");

    // ✅ searchable catalog picker
    const [catalogQuery, setCatalogQuery] = useState("");
    const [showCatalogDropdown, setShowCatalogDropdown] = useState(false);

    // ✅ charge inputs
    const [catalogId, setCatalogId] = useState("");
    const [units, setUnits] = useState<number>(1);

    // pay form
    const [phone, setPhone] = useState("");

    // created entities in the flow
    const [order, setOrder] = useState<Order | null>(null);
    const [invoice, setInvoice] = useState<Invoice | null>(null);
    const [tx, setTx] = useState<PaymentTransaction | null>(null);

    // ✅ resolve admission from selected note
    const selectedAdmission = useMemo(() => {
        if (!selectedNoteId) return null;
        return admissions.find((a: any) => a?.note?.id === selectedNoteId) || null;
    }, [admissions, selectedNoteId]);

    const selectedAdmissionId = selectedAdmission?.id || "";

    const totalBill = useMemo(
        () => charges.reduce((sum, c) => sum + Number((c as any).amount || 0), 0),
        [charges]
    );

    // ✅ quick lookup map
    const catalogById = useMemo(() => {
        const m = new Map<string, CatalogItem>();
        for (const c of catalog) m.set(c.id, c);
        return m;
    }, [catalog]);

    const selectedCatalog = useMemo(() => {
        return catalogById.get(catalogId) || null;
    }, [catalogId, catalogById]);

    const selectedUnitPrice = useMemo(() => {
        const p = Number((selectedCatalog as any)?.unit_price ?? 0);
        return Number.isFinite(p) ? p : 0;
    }, [selectedCatalog]);

    const computedAmount = useMemo(() => {
        const u = Number(units) || 0;
        return u > 0 ? u * selectedUnitPrice : 0;
    }, [units, selectedUnitPrice]);

    const filteredCatalog = useMemo(() => {
        const q = catalogQuery.trim().toLowerCase();
        const list = catalog.filter((c: any) => c?.active !== false);
        if (!q) return list.slice(0, 50);

        return list
            .filter((c: any) => {
                const name = String(c.name || "").toLowerCase();
                const code = String((c as any).code || "").toLowerCase();
                return name.includes(q) || code.includes(q);
            })
            .slice(0, 50);
    }, [catalog, catalogQuery]);

    // ✅ note dropdown options: only notes that have an admission (billable)
    const noteOptions = useMemo(() => {
        const admittedNoteIds = new Set(
            admissions.map((a: any) => a?.note?.id).filter(Boolean)
        );

        return notes
            .filter((n: any) => {
                const v = n?.triage?.visit;
                const p = v?.patient;
                if (!n?.id || !v?.id || !p?.id) return false;
                return admittedNoteIds.has(n.id);
            })
            .map((n: any) => {
                const v = n.triage?.visit;
                const p = v?.patient;
                return {
                    id: n.id,
                    label: `${v?.visit_number} — ${fullName(p)} • ${p?.patient_no || "No#"} • ${v?.status || "-"}`,
                };
            });
    }, [notes, admissions]);

    const load = async () => {
        setErr(null);
        setMessage(null);
        setLoading(true);

        try {
            const [n, a, c, m] = await Promise.all([
                NotesAPI.list(),
                AdmissionsAPI.list(),
                CatalogAPI.list(),
                PaymentMethodsAPI.list(),
            ]);

            setNotes(Array.isArray(n) ? n : []);
            setAdmissions(Array.isArray(a) ? a : []);
            setCatalog(Array.isArray(c) ? c : []);

            const enabled = (Array.isArray(m) ? m : []).filter((x: any) => x.is_enabled);
            setMethods(enabled);

            if (!methodId && enabled.length) setMethodId(enabled[0].id);

            // default note: first billable note
            if (!selectedNoteId) {
                const admittedNoteIds = new Set(
                    (Array.isArray(a) ? a : []).map((x: any) => x?.note?.id).filter(Boolean)
                );
                const firstBillable = (Array.isArray(n) ? n : []).find((x: any) => admittedNoteIds.has(x?.id));
                if (firstBillable?.id) setSelectedNoteId(firstBillable.id);
            }
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to load billing data");
        } finally {
            setLoading(false);
        }
    };

    const loadCharges = async () => {
        if (!selectedAdmission?.id) return;
        try {
            const data = await ChargesAPI.listByAdmission(selectedAdmission.id);
            setCharges(Array.isArray(data) ? data : []);
        } catch {
            setCharges([]);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        // when note changes → admission changes → reload charges
        loadCharges();

        // reset billing flow when switching note/admission
        setOrder(null);
        setInvoice(null);
        setTx(null);

        const p = (selectedAdmission as any)?.note?.triage?.visit?.patient?.phone;
        if (p) setPhone(p);

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedNoteId, selectedAdmission?.id]);

    const addCharge = async () => {
        if (!catalogId) return setErr("Select a catalog item.");
        if (!selectedAdmission?.id) return setErr("Select a note that has an admission.");
        if (!auth?.user?.id) return setErr("Not logged in.");

        const u = Number(units);
        if (!Number.isFinite(u) || u <= 0) return setErr("Units must be at least 1.");

        const unitPrice = Number((selectedCatalog as any)?.unit_price ?? 0);

        // ✅ strict unit price validation
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
            return setErr("Invalid unit price in catalog.");
        }

        const computed = u * unitPrice;

        // ✅ computed amount must be valid
        if (!Number.isFinite(computed) || computed <= 0) {
            return setErr("Computed amount is invalid.");
        }

        // ✅ guard against accidentally sending units as amount (e.g. 1 instead of 3000)
        // If units = 1, computed must equal unitPrice.
        // If units > 1, computed must be >= unitPrice.
        if (computed < unitPrice) {
            return setErr("Computed amount looks wrong. Check units/unit price.");
        }

        // ✅ extra guard: if computed equals units exactly (classic bug), block it
        if (computed === u && unitPrice !== 1) {
            return setErr("Amount looks like units were used instead of price. Please retry.");
        }

        setErr(null);
        setMessage(null);
        setSaving(true);

        try {
            await ChargesAPI.create({
                catalog: catalogId,
                admission: selectedAdmission.id,
                amount: computed, // ✅ ALWAYS computed price
                performed_by: auth.user.id,
                // units: u,
                // unit_price: unitPrice,
            });

            await loadCharges();
            setMessage("Charge added successfully ✅");

            setCatalogId("");
            setCatalogQuery("");
            setUnits(1);
            setShowCatalogDropdown(false);
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to add charge");
        } finally {
            setSaving(false);
        }
    };


    const ensureOrder = async (): Promise<Order> => {
        if (order) return order;

        if (!auth?.user?.id) throw new Error("Not logged in.");

        const visitId = (selectedAdmission as any)?.note?.triage?.visit?.id;
        if (!visitId) throw new Error("Admission has no visit linked.");

        if (!charges.length) throw new Error("No charges to bill. Add charges first.");

        const o = await OrdersAPI.create({
            visit: visitId,
            created_by: auth.user.id,
            order_type: "Admission",
            status: "Draft",
            items: charges.map((c: any) => ({
                id: c?.catalog?.id,
                units: 1,
                selling_price: Number(c?.amount) || 0,
            })),
            notes: `Admission charges for admission ${selectedAdmissionId}`,
        });

        setOrder(o);
        return o;
    };

    const ensureInvoice = async (o: Order): Promise<Invoice> => {
        if (invoice) return invoice;

        if (!auth?.user?.id) throw new Error("Not logged in.");
        if (!o?.id) throw new Error("Missing order id.");

        const inv = await InvoicesAPI.create({
            order: o.id,
            invoice_no: genInvoiceNo(),
            status: "Pending",
            total_amount: Number(totalBill) || 0,
            created_by: auth.user.id,
        });

        setInvoice(inv);
        return inv;
    };

    const waitForPaymentResult = async (transactionId: string, invoiceId: string) => {
        const started = Date.now();
        const timeoutMs = 90_000;
        const intervalMs = 3_000;

        setMessage("STK push sent. Waiting for confirmation...");

        while (Date.now() - started < timeoutMs) {
            const latest = await TransactionsAPI.getById(transactionId);
            setTx(latest);

            const s = String((latest as any)?.status || "").toLowerCase();

            if (["success", "completed", "paid"].includes(s)) {
                setMessage("Payment received ✅ Marking invoice as Paid...");
                try {
                    await InvoicesAPI.update(invoiceId, { status: "Paid" as any });
                } catch {}
                setMessage("Payment received ✅ Invoice updated.");
                return;
            }

            if (["failed", "cancelled", "canceled", "reversed"].includes(s)) {
                setErr("Payment failed/cancelled ❌");
                return;
            }

            await new Promise((r) => setTimeout(r, intervalMs));
        }

        setErr("No confirmation yet. Click Refresh to check again.");
    };

    const payAdmissionBill = async () => {
        setErr(null);
        setMessage(null);

        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!selectedAdmission?.id) return setErr("Select a note that has an admission.");
        if (!phone.trim()) return setErr("Phone is required.");
        if (!methodId) return setErr("No payment method selected. Create/enable one in Admin → Payment Methods.");
        if (!charges.length) return setErr("No charges to bill. Add charges first.");
        if (!Number.isFinite(totalBill) || totalBill <= 0) return setErr("Total must be > 0.");

        setSaving(true);
        try {
            setMessage("Preparing order...");
            const o = await ensureOrder();

            setMessage("Creating invoice...");
            const inv = await ensureInvoice(o);

            setMessage("Recording transaction...");
            const trx = await TransactionsAPI.create({
                invoice: inv.id,
                method: methodId,
                amount: Number(totalBill) || 0,
                phone: phone.trim(),
                status: "Pending",
                performed_by: auth.user.id,
                payload: {},
            });

            setTx(trx);

            setMessage("Sending STK push...");
            await MpesaAPI.stkPush({
                transaction: trx.id,
                phoneNumber: phone.trim(),
            });

            await waitForPaymentResult(trx.id, inv.id);
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to initiate payment");
        } finally {
            setSaving(false);
        }
    };

    const refreshPaymentStatus = async () => {
        setErr(null);
        setMessage(null);

        try {
            if (tx?.id) {
                const latest = await TransactionsAPI.getById(tx.id);
                setTx(latest);
            }
            if (invoice?.id) {
                const latestInv = await InvoicesAPI.getById(invoice.id);
                setInvoice(latestInv);
            }
            setMessage("Refreshed ✅");
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Refresh failed");
        }
    };

    return (
        <div className="space-y-6">
            <Card>
                <div className="flex items-center justify-between gap-2">
                    <div>
                        <h2 className="text-xl font-semibold">Admission Billing</h2>
                        <div className="text-xs text-gray-500">
                            Note → Admission → Charges → Invoice → Transaction → STK push → confirm → mark invoice paid
                        </div>
                    </div>
                    <Button variant="ghost" onClick={load} disabled={loading || saving}>
                        {loading ? "Loading..." : "Refresh"}
                    </Button>
                </div>

                {message && <div className="text-sm text-wa-green mt-2">{message}</div>}
                {err && <div className="text-sm text-wa-red mt-2">{err}</div>}
            </Card>

            {/* ✅ Note selector */}
            <Card>
                <label className="text-xs text-gray-600">Select Note / Visit</label>
                <select
                    className="w-full h-10 rounded-xl border px-3 bg-white"
                    value={selectedNoteId}
                    onChange={(e) => setSelectedNoteId(e.target.value)}
                    disabled={loading || saving}
                >
                    {noteOptions.length === 0 && <option value="">No admitted notes found</option>}
                    <option value="">Select note</option>
                    {noteOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                            {o.label}
                        </option>
                    ))}
                </select>

                {!selectedAdmission && selectedNoteId && (
                    <div className="text-xs text-wa-red mt-2">
                        This note has no admission yet (cannot bill). Admit patient first.
                    </div>
                )}
            </Card>

            {selectedAdmission && (
                <Card>
                    <h3 className="font-semibold">Patient</h3>
                    <div className="text-sm text-gray-600">
                        {(selectedAdmission as any)?.note?.triage?.visit?.patient?.first ?? "—"}{" "}
                        {(selectedAdmission as any)?.note?.triage?.visit?.patient?.last ?? ""} •{" "}
                        {(selectedAdmission as any)?.note?.triage?.visit?.patient?.patient_no ?? "—"}
                    </div>
                </Card>
            )}

            {/* ✅ Searchable Add Charge UI */}
            <Card>
                <h3 className="font-semibold mb-3">Add Charge</h3>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="md:col-span-2 relative">
                        <div className="text-xs text-gray-600 mb-1">Search item</div>
                        <Input
                            placeholder="Type to search catalog..."
                            value={catalogQuery}
                            onChange={(e) => {
                                setCatalogQuery(e.target.value);
                                setShowCatalogDropdown(true);
                            }}
                            onFocus={() => setShowCatalogDropdown(true)}
                            disabled={loading || saving}
                        />

                        {showCatalogDropdown && (
                            <div className="absolute z-20 mt-2 w-full rounded-xl border border-gray-200 bg-white shadow-lg max-h-72 overflow-auto">
                                {filteredCatalog.length === 0 ? (
                                    <div className="p-3 text-sm text-gray-500">No matches.</div>
                                ) : (
                                    filteredCatalog.map((c: any) => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                                            onClick={() => {
                                                setCatalogId(c.id);
                                                setCatalogQuery(`${c.code ? `${c.code} — ` : ""}${c.name}`);
                                                setShowCatalogDropdown(false);
                                            }}
                                        >
                                            <div className="font-medium text-gray-800">
                                                {c.code ? `${c.code} — ` : ""}
                                                {c.name}
                                            </div>
                                            <div className="text-xs text-gray-500">Unit price: {c.unit_price}</div>
                                        </button>
                                    ))
                                )}
                            </div>
                        )}
                    </div>

                    <div>
                        <div className="text-xs text-gray-600 mb-1">Units</div>
                        <Input
                            type="number"
                            min={1}
                            value={String(units)}
                            onChange={(e) => setUnits(Number(e.target.value))}
                            disabled={loading || saving}
                        />
                    </div>

                    <div className="flex items-end">
                        <Button onClick={addCharge} disabled={saving || !catalogId || !selectedAdmission?.id}>
                            {saving ? "Saving..." : "Add Charge"}
                        </Button>
                    </div>
                </div>

                <div className="mt-3 text-xs text-gray-500">
                    Unit price: <span className="font-semibold">{selectedUnitPrice}</span> • Subtotal:{" "}
                    <span className="font-semibold">{computedAmount}</span>
                </div>

                {showCatalogDropdown && (
                    <div className="fixed inset-0 z-10" onClick={() => setShowCatalogDropdown(false)} />
                )}
            </Card>

            {/* ✅ Charges table */}
            <Card>
                <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Charges</h3>
                    <Button
                        variant="ghost"
                        onClick={loadCharges}
                        disabled={loading || saving || !selectedAdmission?.id}
                    >
                        Refresh charges
                    </Button>
                </div>

                <table className="w-full text-sm mt-3">
                    <thead className="text-left text-gray-500">
                    <tr>
                        <th className="p-2">Item</th>
                        <th className="p-2 text-right">Units</th>
                        <th className="p-2 text-right">Unit price</th>
                        <th className="p-2 text-right">Subtotal</th>
                        <th className="p-2 text-right">Amount</th>
                    </tr>
                    </thead>

                    <tbody>
                    {charges.map((c: any) => {
                        const catId = c.catalog?.id;
                        const cat = catId ? catalogById.get(catId) : undefined;

                        const unitPrice = Number((cat as any)?.unit_price ?? 0) || 0;

                        // If backend doesn't store units, assume 1.
                        const u = 1;

                        const amountNum = Number(c.amount ?? 0) || 0;
                        const subtotal = u * unitPrice;

                        return (
                            <tr key={c.id} className="border-t">
                                <td className="p-2">{c.catalog?.name}</td>
                                <td className="p-2 text-right">{u}</td>
                                <td className="p-2 text-right">{unitPrice.toFixed(2)}</td>
                                <td className="p-2 text-right">{subtotal.toFixed(2)}</td>
                                <td className="p-2 text-right">{amountNum.toFixed(2)}</td>
                            </tr>
                        );
                    })}

                    <tr className="border-t font-semibold">
                        <td className="p-2" colSpan={4}>
                            TOTAL
                        </td>
                        <td className="p-2 text-right">{Number(totalBill || 0).toFixed(2)}</td>
                    </tr>
                    </tbody>
                </table>

                <div className="mt-2 text-xs text-gray-500">
                    Note: Units show as 1 unless your backend stores units per charge.
                </div>
            </Card>

            <Card>
                <h3 className="font-semibold mb-2">Pay Bill (Invoice → Transaction → STK)</h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                        <div className="text-xs text-gray-600 mb-1">Phone</div>
                        <Input
                            placeholder="2547..."
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            disabled={saving}
                        />
                    </div>

                    <div>
                        <div className="text-xs text-gray-600 mb-1">Payment method</div>
                        <select
                            className="w-full h-10 rounded-xl border px-3 bg-white"
                            value={methodId}
                            onChange={(e) => setMethodId(e.target.value)}
                            disabled={saving || methods.length === 0}
                        >
                            {methods.length === 0 ? (
                                <option value="">No methods configured</option>
                            ) : (
                                methods.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.name}
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    <div className="flex items-end gap-2">
                        <Button onClick={payAdmissionBill} disabled={saving || totalBill <= 0 || !selectedAdmission?.id}>
                            {saving ? "Processing..." : "Initiate Payment"}
                        </Button>
                        <Button variant="ghost" onClick={refreshPaymentStatus} disabled={saving || (!invoice && !tx)}>
                            Refresh status
                        </Button>
                    </div>
                </div>

                <div className="mt-4 text-xs text-gray-500 space-y-1">
                    <div>Admission: {selectedAdmission?.id || "—"}</div>
                    <div>Order: {order?.id || "—"}</div>
                    <div>Invoice: {invoice?.id ? `${invoice.invoice_no} (${invoice.status})` : "—"}</div>
                    <div>Transaction: {tx?.id ? `${tx.id} (${tx.status})` : "—"}</div>
                </div>
            </Card>
        </div>
    );
}
