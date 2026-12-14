// src/pages/app/AdmissionLedgerPage.tsx
import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import { useAuth } from "../../contexts/AuthContext";

import { AdmissionsAPI, type Admission } from "../../services/admissions.api";
import { ChargesAPI, type Charge } from "../../services/charges.api";
import { CatalogAPI } from "../../services/catalog.api";
import type { CatalogItem } from "../../types/catalog";

// ---------- helpers ----------
const toMoney = (n: number) =>
    new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n);

const toDayKey = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${da}`;
};

const formatWhen = (iso?: string | null) => {
    if (!iso) return "—";
    try {
        return new Date(iso).toLocaleString();
    } catch {
        return iso;
    }
};

const isActiveAdmission = (a: Admission) =>
    String(a.status || "").toLowerCase() === "admitted" && !a.discharged_at;

export default function AdmissionLedgerPage() {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};

    const canView = !!perms["admissions.view"];
    const canDischarge = !!perms["admissions.discharge"];
    const canChargeView = !!perms["admissions.charges.view"];
    const canChargeCreate = !!perms["admissions.charges.create"];

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [admissions, setAdmissions] = useState<Admission[]>([]);
    const [chargesByAdmission, setChargesByAdmission] = useState<Record<string, Charge[]>>(
        {}
    );

    const [q, setQ] = useState("");
    const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "DISCHARGED">("ACTIVE");

    // catalog list for adding charges
    const [catalog, setCatalog] = useState<CatalogItem[]>([]);
    const [loadingCatalog, setLoadingCatalog] = useState(false);

    // modal states: add charge
    const [openCharge, setOpenCharge] = useState(false);
    const [activeAdmission, setActiveAdmission] = useState<Admission | null>(null);
    const [catalogId, setCatalogId] = useState("");

    // ✅ NEW: units instead of manual amount
    const [units, setUnits] = useState<number>(1);

    const [savingCharge, setSavingCharge] = useState(false);

    // discharge confirm
    const [dischargingId, setDischargingId] = useState<string | null>(null);

    const loadCatalog = async () => {
        setLoadingCatalog(true);
        try {
            const items = await CatalogAPI.list();
            const arr = Array.isArray(items) ? items : [];
            setCatalog(arr);
            if (!catalogId && arr?.[0]?.id) setCatalogId(arr[0].id);
        } catch {
            setCatalog([]);
        } finally {
            setLoadingCatalog(false);
        }
    };

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const list = await AdmissionsAPI.list();
            const arr = Array.isArray(list) ? list : [];
            setAdmissions(arr);

            if (canChargeView) {
                const map: Record<string, Charge[]> = {};
                await Promise.all(
                    arr.map(async (a) => {
                        try {
                            map[a.id] = await ChargesAPI.listByAdmission(a.id);
                        } catch {
                            map[a.id] = [];
                        }
                    })
                );
                setChargesByAdmission(map);
            } else {
                setChargesByAdmission({});
            }
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load admissions");
            setAdmissions([]);
            setChargesByAdmission({});
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!canView) return;
        load();
        if (canChargeCreate) loadCatalog();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    const rows = useMemo(() => {
        let data = [...admissions];

        if (filter === "ACTIVE") data = data.filter((a) => isActiveAdmission(a));
        if (filter === "DISCHARGED")
            data = data.filter(
                (a) => String(a.status || "").toLowerCase() === "discharged" || !!a.discharged_at
            );

        const s = q.trim().toLowerCase();
        if (s) {
            data = data.filter((a) => {
                const vno = a.visit?.visit_number || "";
                const p = `${a.visit?.patient?.first || ""} ${a.visit?.patient?.last || ""}`.trim();
                const pno = a.visit?.patient?.patient_no || "";
                const ward = a.ward?.name || "";
                const bed = a.bed?.number || "";
                return (
                    vno.toLowerCase().includes(s) ||
                    p.toLowerCase().includes(s) ||
                    pno.toLowerCase().includes(s) ||
                    ward.toLowerCase().includes(s) ||
                    bed.toLowerCase().includes(s) ||
                    (a.id || "").toLowerCase().includes(s)
                );
            });
        }

        return data.sort((a, b) => (a.admitted_at < b.admitted_at ? 1 : -1));
    }, [admissions, q, filter]);

    const grandTotal = (admissionId: string) => {
        const list = chargesByAdmission[admissionId] || [];
        return list.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
    };

    const getDailyBuckets = (admissionId: string) => {
        const list = chargesByAdmission[admissionId] || [];
        const buckets: Record<string, Charge[]> = {};

        for (const c of list) {
            const day = toDayKey(c.charged_at);
            (buckets[day] ||= []).push(c);
        }

        return Object.entries(buckets)
            .map(([day, charges]) => ({
                day,
                charges: charges.sort((a, b) => (a.charged_at < b.charged_at ? 1 : -1)),
                total: charges.reduce((sum, c) => sum + (Number(c.amount) || 0), 0),
            }))
            .sort((a, b) => (a.day < b.day ? 1 : -1));
    };

    const openAddCharge = (a: Admission) => {
        setActiveAdmission(a);
        setOpenCharge(true);
        setErr(null);

        if (!catalogId && catalog?.[0]?.id) setCatalogId(catalog[0].id);

        // ✅ default units
        setUnits(1);
    };

    const closeChargeModal = () => {
        setOpenCharge(false);
        setActiveAdmission(null);
        setUnits(1);
    };

    // ✅ selected catalog + computed amounts for modal
    const selectedCatalog = useMemo(() => {
        return catalog.find((c) => c.id === catalogId) || null;
    }, [catalog, catalogId]);

    const unitPrice = useMemo(() => {
        const p = Number((selectedCatalog as any)?.unit_price ?? 0);
        return Number.isFinite(p) ? p : 0;
    }, [selectedCatalog]);

    const computedAmount = useMemo(() => {
        const u = Math.max(1, Number(units) || 1);
        return u * unitPrice;
    }, [units, unitPrice]);

    const addCharge = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeAdmission) return;
        if (!auth?.user?.id) return setErr("You are not logged in.");
        if (!catalogId) return setErr("Select a catalog item.");

        const u = Math.max(1, Number(units) || 1);
        if (!Number.isFinite(u) || u <= 0) return setErr("Units must be at least 1.");

        // ✅ validation: prevent saving 1.00 when unit_price is 3000
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
            return setErr("Invalid unit price in catalog.");
        }

        if (!Number.isFinite(computedAmount) || computedAmount <= 0) {
            return setErr("Computed amount is invalid.");
        }

        // ✅ guard against classic “units accidentally saved as amount”
        if (computedAmount === u && unitPrice !== 1) {
            return setErr("Amount looks wrong (units used instead of price). Please retry.");
        }

        setErr(null);
        setSavingCharge(true);
        try {
            await ChargesAPI.create({
                admission: activeAdmission.id,
                catalog: catalogId,
                amount: computedAmount, // ✅ ALWAYS computed
                performed_by: auth.user.id,
            });

            const fresh = await ChargesAPI.listByAdmission(activeAdmission.id);
            setChargesByAdmission((prev) => ({ ...prev, [activeAdmission.id]: fresh }));
            closeChargeModal();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to add charge");
        } finally {
            setSavingCharge(false);
        }
    };

    const discharge = async (a: Admission) => {
        if (!canDischarge) return;
        if (!a?.id) return;

        setErr(null);
        setDischargingId(a.id);
        try {
            await AdmissionsAPI.discharge(a.id);
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to discharge admission");
        } finally {
            setDischargingId(null);
        }
    };

    if (!canView) {
        return (
            <Card>
                <div className="text-sm text-gray-600">You don’t have access to Admissions Ledger.</div>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Admissions Ledger</div>
                    <div className="text-xs text-gray-500">
                        Track admitted patient charges daily until discharge and total bill at end of stay.
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh"}
                    </Button>
                </div>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            <Card>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <Input
                            placeholder="Search patient / visit / ward / bed..."
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                        />
                        <select
                            className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value as any)}
                        >
                            <option value="ACTIVE">Active</option>
                            <option value="DISCHARGED">Discharged</option>
                            <option value="ALL">All</option>
                        </select>
                    </div>

                    <div className="text-xs text-gray-500">
                        Showing <span className="font-semibold">{rows.length}</span> admissions
                    </div>
                </div>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Patient</th>
                            <th className="p-2">Visit</th>
                            <th className="p-2">Ward / Bed</th>
                            <th className="p-2">Status</th>
                            <th className="p-2">Admitted</th>
                            <th className="p-2">Discharged</th>
                            <th className="p-2">Total (KES)</th>
                            <th className="p-2">Action</th>
                        </tr>
                        </thead>

                        <tbody>
                        {loading && (
                            <tr>
                                <td colSpan={8} className="p-4 text-center text-gray-500">
                                    Loading...
                                </td>
                            </tr>
                        )}

                        {!loading && rows.length === 0 && (
                            <tr>
                                <td colSpan={8} className="p-4 text-center text-gray-500">
                                    No admissions found.
                                </td>
                            </tr>
                        )}

                        {!loading &&
                            rows.map((a) => {
                                const p = a.visit?.patient;
                                const total = canChargeView ? grandTotal(a.id) : 0;
                                const active = isActiveAdmission(a);

                                return (
                                    <tr key={a.id} className="border-t align-top">
                                        <td className="p-2">
                                            <div className="font-medium">
                                                {(p?.patient_no ? `${p.patient_no} — ` : "") +
                                                    `${p?.first || ""} ${p?.last || ""}`}
                                            </div>
                                            <div className="text-xs text-gray-500">{p?.phone || ""}</div>
                                        </td>

                                        <td className="p-2">{a.visit?.visit_number}</td>

                                        <td className="p-2">
                                            <div className="font-medium">{a.ward?.name || "—"}</div>
                                            <div className="text-xs text-gray-500">{a.bed?.number || "—"}</div>
                                        </td>

                                        <td className="p-2">
                                                <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs">
                                                    {a.status}
                                                </span>
                                        </td>

                                        <td className="p-2 text-xs text-gray-600">{formatWhen(a.admitted_at)}</td>
                                        <td className="p-2 text-xs text-gray-600">{formatWhen(a.discharged_at)}</td>

                                        <td className="p-2">
                                            {canChargeView ? (
                                                <span className="font-semibold">{toMoney(total)}</span>
                                            ) : (
                                                <span className="text-gray-400 text-xs">No access</span>
                                            )}
                                        </td>

                                        <td className="p-2">
                                            <div className="flex flex-col gap-2">
                                                <Button
                                                    variant="ghost"
                                                    onClick={() => openAddCharge(a)}
                                                    disabled={!canChargeCreate || !canChargeView}
                                                >
                                                    Add charge
                                                </Button>

                                                <Button
                                                    variant="danger"
                                                    onClick={() => discharge(a)}
                                                    disabled={!canDischarge || !active || dischargingId === a.id}
                                                >
                                                    {dischargingId === a.id ? "Discharging..." : "Discharge"}
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Details: daily charge breakdown per admission */}
            {canChargeView && rows.length > 0 && (
                <div className="space-y-4">
                    {rows.map((a) => {
                        const buckets = getDailyBuckets(a.id);
                        const p = a.visit?.patient;
                        const total = grandTotal(a.id);

                        return (
                            <Card key={`ledger-${a.id}`}>
                                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                                    <div>
                                        <div className="text-sm font-semibold text-gray-800">
                                            {a.visit?.visit_number} —{" "}
                                            {(p?.patient_no ? `${p.patient_no} — ` : "") +
                                                `${p?.first || ""} ${p?.last || ""}`}
                                        </div>
                                        <div className="text-xs text-gray-500">
                                            {a.ward?.name || "—"} • {a.bed?.number || "—"} • Admitted:{" "}
                                            {formatWhen(a.admitted_at)} • Status: {a.status}
                                        </div>
                                    </div>

                                    <div className="text-sm">
                                        <span className="text-gray-500 mr-2">Total:</span>
                                        <span className="font-semibold">KES {toMoney(total)}</span>
                                    </div>
                                </div>

                                <div className="mt-4 space-y-3">
                                    {buckets.length === 0 ? (
                                        <div className="text-sm text-gray-500">No charges recorded yet.</div>
                                    ) : (
                                        buckets.map((b) => (
                                            <div key={b.day} className="rounded-xl border border-gray-200 p-3">
                                                <div className="flex items-center justify-between">
                                                    <div className="text-sm font-semibold text-gray-700">{b.day}</div>
                                                    <div className="text-sm font-semibold">KES {toMoney(b.total)}</div>
                                                </div>

                                                <div className="overflow-auto mt-3">
                                                    <table className="min-w-full text-sm">
                                                        <thead className="text-left text-gray-500">
                                                        <tr>
                                                            <th className="p-2">Time</th>
                                                            <th className="p-2">Item</th>
                                                            <th className="p-2">Category</th>
                                                            <th className="p-2">By</th>
                                                            <th className="p-2 text-right">Amount</th>
                                                        </tr>
                                                        </thead>
                                                        <tbody>
                                                        {b.charges.map((c) => (
                                                            <tr key={c.id} className="border-t">
                                                                <td className="p-2 text-xs text-gray-600">
                                                                    {new Date(c.charged_at).toLocaleTimeString()}
                                                                </td>
                                                                <td className="p-2">
                                                                    <div className="font-medium">{c.catalog?.name}</div>
                                                                    <div className="text-xs text-gray-500">{c.catalog?.code}</div>
                                                                </td>
                                                                <td className="p-2">{c.catalog?.category}</td>
                                                                <td className="p-2 text-xs text-gray-600">
                                                                    {c.performed_by?.username ||
                                                                        c.performed_by?.email ||
                                                                        "—"}
                                                                </td>
                                                                <td className="p-2 text-right font-semibold">
                                                                    {toMoney(Number(c.amount) || 0)}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}

            {/* Add charge modal */}
            <Modal open={openCharge} title="Add admission charge" onClose={closeChargeModal}>
                {!activeAdmission ? null : (
                    <div className="space-y-4">
                        <div className="text-xs text-gray-500">
                            Admission: <span className="font-medium text-gray-700">{activeAdmission.id}</span>
                        </div>

                        <Card>
                            <form onSubmit={addCharge} className="space-y-4">
                                <div>
                                    <div className="text-xs text-gray-600">Catalog item</div>
                                    <select
                                        className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white w-full"
                                        value={catalogId}
                                        onChange={(e) => setCatalogId(e.target.value)}
                                        disabled={loadingCatalog || catalog.length === 0}
                                    >
                                        {catalog.length === 0 ? (
                                            <option value="">No catalog items found</option>
                                        ) : (
                                            catalog.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.code} — {c.name} ({c.category})
                                                </option>
                                            ))
                                        )}
                                    </select>
                                    <div className="text-[11px] text-gray-400 mt-1">
                                        Tip: Wards can also have a catalog item for daily bed/ward fee.
                                    </div>
                                </div>

                                {/* ✅ Units input (replaces manual amount) */}
                                <div>
                                    <div className="text-xs text-gray-600">Units (days/qty)</div>
                                    <Input
                                        type="number"
                                        min={1}
                                        value={String(units)}
                                        onChange={(e) => setUnits(Number(e.target.value))}
                                        placeholder="e.g. 1"
                                    />
                                </div>

                                {/* ✅ computed summary */}
                                <div className="text-xs text-gray-500">
                                    Unit price: <span className="font-semibold">{toMoney(unitPrice)}</span> • Amount:{" "}
                                    <span className="font-semibold">{toMoney(computedAmount)}</span>
                                </div>

                                {err && <div className="text-sm text-wa-red">{err}</div>}

                                <div className="flex items-center gap-2">
                                    <Button type="submit" disabled={!canChargeCreate || savingCharge}>
                                        {savingCharge ? "Saving..." : "Add charge"}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={closeChargeModal}
                                        disabled={savingCharge}
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            </form>
                        </Card>
                    </div>
                )}
            </Modal>
        </div>
    );
}
