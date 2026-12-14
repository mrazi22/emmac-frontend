import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";

import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";

import { VisitsAPI, type Visit } from "../../services/visits.api";
import { TriageAPI, type Triage } from "../../services/triage.api";
import { OrdersAPI, type Order } from "../../services/orders.api";
import { AdmissionsAPI, type Admission } from "../../services/admissions.api";
import { NotesAPI, type ClinicalNote } from "../../services/notes.api";

/* =========================
   helpers
========================= */

const fmt = (d?: string | null) => {
    if (!d) return "—";
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return "—";
    return dt.toLocaleString();
};

const safeArr = <T,>(v: any): T[] => (Array.isArray(v) ? v : []);

const tone = (kind: string, value: any) => {
    const v = String(value || "").toLowerCase();

    // common
    if (v.includes("reject") || v.includes("fail") || v.includes("cancel"))
        return "bg-red-100 text-red-700 border-red-200";
    if (v.includes("pend") || v.includes("draft") || v.includes("processing") || v.includes("ordered"))
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
    if (v.includes("approve") || v.includes("paid") || v.includes("ready") || v.includes("complete"))
        return "bg-green-100 text-green-700 border-green-200";

    // visit/admission specifics
    if (kind === "admission" && v.includes("discharg"))
        return "bg-slate-100 text-slate-700 border-slate-200";

    return "bg-gray-100 text-gray-700 border-gray-200";
};

function StatusBadge(props: { kind: string; value: any }) {
    return (
        <span
            className={`inline-flex items-center px-2 py-[2px] rounded-full text-[11px] font-medium border ${tone(
                props.kind,
                props.value
            )}`}
        >
      {String(props.value ?? "—")}
    </span>
    );
}

export default function VisitDetailsPage() {
    const { id } = useParams<{ id: string }>();

    const [visit, setVisit] = useState<Visit | null>(null);
    const [triage, setTriage] = useState<Triage[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [admission, setAdmission] = useState<Admission | null>(null);
    const [notes, setNotes] = useState<ClinicalNote[]>([]);

    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState<string | null>(null);

    const load = async () => {
        if (!id) return;

        setLoading(true);
        setErr(null);

        try {
            // ✅ parallel core fetches
            const [v, t, o, admissions] = await Promise.all([
                VisitsAPI.getById(id),
                TriageAPI.byVisit(id),
                OrdersAPI.listByVisit(id),
                AdmissionsAPI.list(),
            ]);

            // ✅ get admission related to this visit
            const relatedAdmission =
                (Array.isArray(admissions)
                    ? admissions.find((a) => a?.note?.triage?.visit?.id === id)
                    : null) || null;

            // ✅ fetch notes for all triage rows in parallel
            const triageArr = Array.isArray(t) ? t : [];
            const notesBatches = await Promise.all(triageArr.map((tri) => NotesAPI.byTriage(tri.id)));
            const visitNotes = notesBatches.flat();

            setVisit(v);
            setTriage(triageArr);
            setOrders(Array.isArray(o) ? o : []);
            setAdmission(relatedAdmission);
            setNotes(Array.isArray(visitNotes) ? visitNotes : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load visit");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    const dischargeSummary = useMemo(() => {
        const n: any = admission?.note || null;
        return (
            n?.discharge_summary ||
            n?.dischargeSummary ||
            n?.summary ||
            n?.discharge_notes ||
            null
        );
    }, [admission]);

    const onPrint = () => {
        // simplest: print current page
        window.print();
    };

    if (loading) return <Card>Loading visit...</Card>;
    if (!visit) return <Card>Visit not found.</Card>;

    return (
        <div className="space-y-6">
            {/* ================= VISIT OVERVIEW ================= */}
            <Card>
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="text-xl font-semibold">Visit #{visit.visit_number}</div>

                        <div className="text-sm text-gray-600 mt-1 flex items-center gap-2">
                            <span className="text-gray-500">Status:</span>
                            <StatusBadge kind="visit" value={visit.status} />
                        </div>

                        <div className="text-sm text-gray-500 mt-1">Created: {fmt(visit.created_at)}</div>
                    </div>

                    <div className="flex gap-2">
                        <Button variant="secondary" onClick={load}>
                            Refresh
                        </Button>
                        <Button onClick={onPrint}>Print Visit Summary</Button>
                    </div>
                </div>
            </Card>

            {/* ================= TRIAGE ================= */}
            {triage.length > 0 && (
                <Card>
                    <div className="text-lg font-semibold mb-3">Triage</div>
                    {triage.map((t) => (
                        <div key={t.id} className="text-sm space-y-1 border-b last:border-b-0 pb-3 mb-3 last:pb-0 last:mb-0">
                            <div>
                                <b>Chief Complaint:</b> {t.chief_complaint || "—"}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                                <div>
                                    <b>Temp:</b> {t.temperature || "—"}
                                </div>
                                <div>
                                    <b>BP:</b> {t.bp_systolic ?? "—"}/{t.bp_diastolic ?? "—"}
                                </div>
                                <div>
                                    <b>Pulse:</b> {t.pulse ?? "—"}
                                </div>
                                <div>
                                    <b>Resp:</b> {t.resp_rate ?? "—"}
                                </div>
                                <div>
                                    <b>SpO2:</b> {t.spo2 || "—"}
                                </div>
                                <div>
                                    <b>Weight:</b> {t.weight_kg || "—"}
                                </div>
                            </div>
                            <div className="text-xs text-gray-500">Recorded: {fmt(t.created_at)}</div>
                        </div>
                    ))}
                </Card>
            )}

            {/* ================= DOCTOR NOTES ================= */}
            {notes.length > 0 && (
                <Card>
                    <div className="text-lg font-semibold mb-3">Doctor Notes</div>

                    {notes.map((n) => (
                        <div key={n.id} className="border rounded-xl p-3 mb-3 text-sm space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <b>Doctor:</b>{" "}
                                    {n.doctor?.first ||
                                        n.doctor?.username ||
                                        n.doctor?.email ||
                                        "—"}
                                </div>

                                {n.admit_requested ? (
                                    <StatusBadge kind="note" value={n.admit_status || "requested"} />
                                ) : (
                                    <span className="text-xs text-gray-400">—</span>
                                )}
                            </div>

                            <div>
                                <b>Complaint:</b> {n.complaint || "—"}
                            </div>
                            <div>
                                <b>Assessment:</b> {n.assessment || "—"}
                            </div>
                            <div>
                                <b>Diagnosis:</b> {n.diagnosis || "—"}
                            </div>
                            <div>
                                <b>Plan:</b> {n.plan || "—"}
                            </div>

                            {n.admit_requested && (
                                <div className="mt-2 text-sm">
                                    <b>Admission Requested:</b> YES
                                    <div>
                                        <b>Reason:</b> {n.admit_reason || "—"}
                                    </div>
                                </div>
                            )}

                            <div className="text-xs text-gray-500">
                                Created: {fmt(n.created_at)}
                            </div>
                        </div>
                    ))}
                </Card>
            )}

            {/* ================= ORDERS ================= */}
            <Card>
                <div className="text-lg font-semibold mb-3">Orders</div>

                {orders.length === 0 && (
                    <div className="text-sm text-gray-500">No orders for this visit.</div>
                )}

                {orders.map((o) => {
                    const items = safeArr<any>(o.items);
                    const labOrders = safeArr<any>(o.lab_orders); // ✅ FIX: always an array

                    return (
                        <div key={o.id} className="border rounded-xl p-3 mb-3">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <div className="font-semibold">{String(o.order_type || "").toUpperCase()}</div>
                                    <div className="text-xs text-gray-500">{o.id}</div>
                                </div>

                                <div className="flex flex-col items-end gap-1">
                                    <StatusBadge kind="order" value={o.status} />

                                    {o.insurance?.required ? (
                                        <div className="text-xs text-gray-600 flex items-center gap-2">
                                            <span>{o.insurance.provider || "SHA"}</span>
                                            <StatusBadge kind="insurance" value={o.insurance.status} />
                                        </div>
                                    ) : (
                                        <span className="text-xs text-gray-500">CASH / MPESA</span>
                                    )}
                                </div>
                            </div>

                            {items.length > 0 && (
                                <ul className="list-disc ml-5 mt-2 text-sm">
                                    {items.map((it) => (
                                        <li key={it.id}>
                                            {it.name} × {it.units}
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {/* ✅ FIX: safe lab orders rendering */}
                            {labOrders.length > 0 && (
                                <div className="mt-3 border-t pt-3">
                                    <div className="text-sm font-semibold">Lab Tests</div>

                                    {labOrders.map((lo: any) => (
                                        <div key={lo.id} className="text-xs ml-1 mt-2">
                                            <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {lo.test_name || lo.test_code || "Lab Test"}
                        </span>
                                                <StatusBadge kind="lab" value={lo.status} />
                                            </div>

                                            {lo.result ? (
                                                <div className="ml-4 mt-1 text-gray-600">
                                                    Result: {typeof lo.result === "string" ? lo.result : JSON.stringify(lo.result)}
                                                </div>
                                            ) : null}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </Card>

            {/* ================= ADMISSION ================= */}
            {admission && (
                <Card>
                    <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="text-lg font-semibold">Admission</div>
                        <StatusBadge kind="admission" value={admission.status} />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                        <div>
                            <b>Ward:</b> {admission.ward?.name || "—"}
                        </div>
                        <div>
                            <b>Bed:</b> {admission.bed?.number || "—"}
                        </div>
                        <div>
                            <b>Admitted:</b> {fmt(admission.admitted_at)}
                        </div>
                        <div>
                            <b>Discharged:</b> {fmt(admission.discharged_at)}
                        </div>
                    </div>

                    {admission.insurance?.required && (
                        <div className="mt-3 text-sm flex items-center gap-2">
                            <b>Insurance:</b>
                            <span>{admission.insurance.provider || "SHA"}</span>
                            <StatusBadge kind="insurance" value={admission.insurance.status} />
                        </div>
                    )}

                    {/* ✅ Discharge Summary */}
                    {(admission.discharged_at || dischargeSummary) && (
                        <div className="mt-4 border-t pt-4">
                            <div className="text-md font-semibold mb-2">Discharge Summary</div>
                            {dischargeSummary ? (
                                <div className="text-sm text-gray-700 whitespace-pre-wrap">
                                    {String(dischargeSummary)}
                                </div>
                            ) : (
                                <div className="text-sm text-gray-500">No discharge summary recorded.</div>
                            )}
                        </div>
                    )}
                </Card>
            )}

            {err && <div className="text-sm text-wa-red">{err}</div>}
        </div>
    );
}
