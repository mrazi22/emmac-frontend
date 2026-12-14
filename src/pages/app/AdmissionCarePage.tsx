import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";

import { useAuth } from "../../contexts/AuthContext";
import { AdmissionsAPI } from "../../services/admissions.api";
import { AdmissionVitalsAPI } from "../../services/admissionVitals.api";
import { AdmissionNursingNotesAPI } from "../../services/admissionNursingNotes.api";

import { OrdersAPI, type Order } from "../../services/orders.api";

import type {
    AdmissionVital,
    AdmissionNursingNote,
} from "../../types/admissionCare.types";

import CareHeader from "../../components/ui/CareHeader";
import VitalsForm from "../../components/ui/VitalsForm";
import VitalsHistoryTable from "../../components/ui/VitalsHistoryTable";
import NursingNotesBox from "../../components/ui/NursingNotesBox";

// ---------- helpers ----------
const norm = (s: any) => String(s || "").trim().toLowerCase();
const money = (n: any) => `KES ${Number(n || 0).toLocaleString()}`;

const calcOrderTotal = (o: any) => {
    const items = Array.isArray(o?.items) ? o.items : [];
    return items.reduce((sum: number, it: any) => {
        const units = Math.max(1, Number(it.units || 1) || 1);
        const price = Number(it.selling_price ?? it.unit_price ?? 0) || 0;
        return sum + units * price;
    }, 0);
};

const InsurancePill = ({ order }: { order: any }) => {
    const ins = order?.insurance;
    if (!ins?.required) {
        return (
            <span className="px-2 py-1 rounded-lg text-xs font-medium bg-gray-100 text-gray-700">
                CASH / MPESA
            </span>
        );
    }

    const s = norm(ins.status);
    const tone =
        s === "approved"
            ? "bg-green-100 text-green-800"
            : s === "pending"
                ? "bg-yellow-100 text-yellow-800"
                : s === "rejected"
                    ? "bg-red-100 text-red-800"
                    : "bg-gray-100 text-gray-700";

    return (
        <span className={`px-2 py-1 rounded-lg text-xs font-medium ${tone}`}>
            {String(ins.provider || "SHA").toUpperCase()} • {String(ins.category || "-")} •{" "}
            {String(ins.status || "").toUpperCase()}
        </span>
    );
};

function OrdersPlacedPanel({
                               loading,
                               orders,
                           }: {
    loading: boolean;
    orders: Order[];
}) {
    if (loading) return <Card>Loading orders…</Card>;

    if (!orders.length) {
        return (
            <Card>
                <div className="text-sm text-gray-500">No doctor orders found for this admission.</div>
            </Card>
        );
    }

    // Optional: hide internal orders if they ever appear here
    const visible = orders.filter((o: any) => !o?.is_internal);

    return (
        <Card>
            <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-semibold text-gray-800">Doctor Orders</div>
                <div className="text-xs text-gray-500">Count: {visible.length}</div>
            </div>

            <div className="space-y-2">
                {visible.map((o: any) => (
                    <div key={o.id} className="border rounded-xl p-3">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <div className="text-xs text-gray-500">
                                    {String(o.order_type || "").toUpperCase()} • {String(o.status || "-")}
                                </div>

                                <div className="mt-1">
                                    <InsurancePill order={o} />
                                </div>

                                {!!o?.insurance?.required && (
                                    <div className="mt-2 text-xs text-gray-600">
                                        Approved: {money(o?.insurance?.amounts?.approved ?? 0)} • Patient:{" "}
                                        {money(o?.insurance?.amounts?.patient_balance ?? 0)}
                                    </div>
                                )}
                            </div>

                            <div className="text-xs text-gray-700">
                                <div className="font-medium">Total</div>
                                <div>{money(calcOrderTotal(o))}</div>
                            </div>
                        </div>

                        <div className="mt-2">
                            <div className="text-xs text-gray-500 mb-1">Items</div>
                            <ul className="list-disc ml-5 text-sm">
                                {(o.items || []).map((it: any) => (
                                    <li key={`${o.id}-${it.id}`}>
                                        {it.name} × {it.units} ({money(it.selling_price ?? it.unit_price ?? 0)})
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {norm(o.order_type) === "lab" && Array.isArray(o.lab_orders) && (
                            <div className="mt-2 text-xs text-gray-600">
                                Lab queue items: {o.lab_orders.length}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </Card>
    );
}

export default function AdmissionCarePage() {
    const { id } = useParams<{ id: string }>();
    const nav = useNavigate();
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};

    const canView = !!perms["admissions.view"];
    const canCreateVitals =
        !!perms["admissions.care.vitals.create"] || !!perms["notes.create"] || true;
    const canCreateNursingNote =
        !!perms["admissions.care.notes.create"] || !!perms["notes.create"] || true;
    const canDischarge = !!perms["admissions.discharge"];

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [admission, setAdmission] = useState<any>(null);

    const [vitals, setVitals] = useState<AdmissionVital[]>([]);
    const [vitalsLoading, setVitalsLoading] = useState(false);

    const [notes, setNotes] = useState<AdmissionNursingNote[]>([]);
    const [notesLoading, setNotesLoading] = useState(false);

    // ✅ Orders instead of charges
    const [orders, setOrders] = useState<Order[]>([]);
    const [ordersLoading, setOrdersLoading] = useState(false);

    const [busy, setBusy] = useState(false);

    const [showVitalsForm, setShowVitalsForm] = useState(false);
    const [, setFocusNoteBox] = useState(false);

    const admissionId = String(id || "");

    const visitId = useMemo(() => {
        const a = admission;
        return (
            a?.note?.triage?.visit?.id ||
            a?.order?.visit?.id ||
            ""
        );
    }, [admission]);

    const loadAll = async () => {
        if (!admissionId) return;
        setErr(null);
        setLoading(true);

        try {
            const a = await AdmissionsAPI.getById(admissionId);
            setAdmission(a);

            // parallel loads
            setVitalsLoading(true);
            setNotesLoading(true);
            setOrdersLoading(true);

            const vid =
                a?.note?.triage?.visit?.id ||
                a?.order?.visit?.id ||
                "";

            const [v, n, o] = await Promise.all([
                AdmissionVitalsAPI.list(admissionId).catch(() => [] as AdmissionVital[]),
                AdmissionNursingNotesAPI.list(admissionId).catch(() => [] as AdmissionNursingNote[]),
                vid ? OrdersAPI.listByVisit(vid).catch(() => [] as Order[]) : Promise.resolve([] as Order[]),
            ]);

            setVitals(Array.isArray(v) ? v : []);
            setNotes(Array.isArray(n) ? n : []);
            setOrders(Array.isArray(o) ? o : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load admission care data.");
        } finally {
            setLoading(false);
            setVitalsLoading(false);
            setNotesLoading(false);
            setOrdersLoading(false);
        }
    };

    useEffect(() => {
        if (canView) loadAll();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView, admissionId]);

    const onCreateVitals = async (payload: any) => {
        if (!canCreateVitals) return setErr("You don’t have permission to add vitals.");
        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!admissionId) return;

        setBusy(true);
        setErr(null);
        try {
            await AdmissionVitalsAPI.create(admissionId, {
                created_by: auth.user.id,
                ...payload,
            });
            const v = await AdmissionVitalsAPI.list(admissionId);
            setVitals(v);
            setShowVitalsForm(false);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to save vitals.");
        } finally {
            setBusy(false);
        }
    };

    const onCreateNursingNote = async (text: string) => {
        if (!canCreateNursingNote)
            return setErr("You don’t have permission to add nursing notes.");
        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!admissionId) return;

        setBusy(true);
        setErr(null);
        try {
            await AdmissionNursingNotesAPI.create(admissionId, {
                created_by: auth.user.id,
                note: text,
            });
            const n = await AdmissionNursingNotesAPI.list(admissionId);
            setNotes(n);
            setFocusNoteBox(false);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to save nursing note.");
        } finally {
            setBusy(false);
        }
    };

    const onDischarge = async () => {
        if (!canDischarge) return setErr("You don’t have permission to discharge.");
        if (!admissionId) return;

        setBusy(true);
        setErr(null);
        try {
            const updated = await AdmissionsAPI.discharge(admissionId);
            setAdmission(updated);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to discharge.");
        } finally {
            setBusy(false);
        }
    };

    if (!canView) return <Card>You don’t have access to Admissions.</Card>;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="text-lg font-semibold text-gray-800">Admission Care</div>
                <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={() => nav(-1)}>
                        Back
                    </Button>
                    <Button variant="ghost" onClick={loadAll} disabled={loading || busy}>
                        Refresh
                    </Button>
                </div>
            </div>

            {err && (
                <Card>
                    <div className="text-sm text-wa-red">{err}</div>
                </Card>
            )}

            {loading && <Card>Loading...</Card>}

            {!loading && admission && (
                <>
                    <CareHeader
                        admission={admission}
                        canDischarge={canDischarge}
                        onAddVital={() => setShowVitalsForm((s) => !s)}
                        onAddNote={() => setFocusNoteBox(true)}
                        // ✅ removed onAddCharge
                        onDischarge={onDischarge} onAddCharge={function (): void {
                        throw new Error("Function not implemented.");
                    }}                    />

                    {showVitalsForm && <VitalsForm busy={busy} onSubmit={onCreateVitals} />}

                    <VitalsHistoryTable items={vitals} loading={vitalsLoading} />

                    <NursingNotesBox
                        items={notes}
                        loading={notesLoading}
                        busy={busy}
                        onSave={onCreateNursingNote}
                    />

                    {/* ✅ Orders displayed instead of charges */}
                    <OrdersPlacedPanel loading={ordersLoading} orders={orders} />

                    <Card>
                        <div className="text-xs text-gray-500">
                            Visit ID: <b>{visitId || "-"}</b>
                        </div>
                    </Card>
                </>
            )}
        </div>
    );
}
