import Modal from "./Modal";
import Card from "./Card";
import Button from "./Button";

import type { Admission } from "../../services/admissions.api";
import type { Order } from "../../services/orders.api";
import type { ClinicalNote } from "../../services/notes.api";
import type { NursingNote } from "../../services/nursing-notes.api";

import InsuranceBadge from "./InsuranceBadge";
import { fullName, isDischarged } from "../../utils/admissions.helpers";

type Props = {
    open: boolean;
    onClose: () => void;

    active: Admission | null;

    canDischarge: boolean;
    dischargingId: string | null;
    onDischarge: (a: Admission) => void;

    loadingNotes: boolean;

    // ✅ orders loaded by visit endpoint
    orders: Order[];
    ordersLoading: boolean;

    doctorNotes: ClinicalNote[];
    nursingNotes: NursingNote[];
};

export default function AdmissionDetailsModal(props: Props) {
    const {
        open,
        onClose,
        active,
        canDischarge,
        dischargingId,
        onDischarge,
        loadingNotes,
        orders,
        ordersLoading,
        doctorNotes,
        nursingNotes,
    } = props;

    if (!active) {
        return <Modal open={open} title="Admission details" onClose={onClose} />;
    }

    // ✅ robust visit derivation (note → fallback order)
    const note: any = (active as any).note;
    const triage: any = note?.triage;
    const visit: any = triage?.visit || (active as any)?.order?.visit;
    const patient: any = visit?.patient;

    // --- insurance helpers (robust) ---
    const ins: any = (active as any)?.insurance || null;
    const insStatus = String(ins?.status || "not_required").toLowerCase();

    // treat as insured if status is not "not_required" OR provider/category exists OR required true
    const isInsured =
        ins?.required === true ||
        insStatus !== "not_required" ||
        !!ins?.provider ||
        !!ins?.category;

    // block billing ONLY when insured AND status is pending/rejected
    const billingBlocked = isInsured && ["pending", "rejected"].includes(insStatus);

    const isActiveAdmission = !isDischarged(active);

    return (
        <Modal open={open} title="Admission details" onClose={onClose}>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="text-xs text-gray-500">
                        Ticket/Visit:{" "}
                        <span className="font-semibold">{visit?.visit_number || "-"}</span>
                    </div>

                    {isActiveAdmission && canDischarge && (
                        <Button
                            variant="danger"
                            onClick={() => onDischarge(active)}
                            disabled={dischargingId === (active as any).id}
                        >
                            {dischargingId === (active as any).id ? "Discharging..." : "Discharge"}
                        </Button>
                    )}
                </div>

                {/* Insurance */}
                <Card>
                    <div className="text-sm font-semibold">Insurance (Admission)</div>

                    <div className="mt-2 text-sm">
                        <div>
                            <span className="text-gray-500">Type:</span>{" "}
                            {isInsured ? "Insured" : "Cash / MPesa"}
                        </div>

                        <div className="mt-1">
                            <span className="text-gray-500">Status:</span>{" "}
                            <InsuranceBadge insurance={{ ...(ins || {}), required: isInsured }} />
                        </div>

                        {ins?.checked_at && (
                            <div className="mt-1 text-xs text-gray-500">
                                Last checked: {new Date(ins.checked_at).toLocaleString()}
                            </div>
                        )}

                        {/* optional debug while testing */}
                        {/*
                        <div className="mt-2 text-[11px] text-gray-400">
                          debug: status={String(ins?.status)} required={String(ins?.required)} provider={String(ins?.provider)}
                        </div>
                        */}
                    </div>

                    {billingBlocked && (
                        <div className="mt-3 p-3 rounded bg-yellow-50 text-yellow-800 text-sm">
                            Insurance authorization pending. Billing is disabled.
                        </div>
                    )}
                </Card>

                {/* Patient biodata */}
                <Card>
                    <div className="text-sm font-semibold text-gray-800">Patient biodata</div>
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-700">
                        <div>
                            <span className="text-gray-500">Name:</span> {fullName(patient)}
                        </div>
                        <div>
                            <span className="text-gray-500">Patient No:</span> {patient?.patient_no || "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">Sex:</span> {patient?.sex || "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">DOB:</span>{" "}
                            {patient?.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString() : "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">Phone:</span> {patient?.phone || "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">National ID:</span> {patient?.national_id || "-"}
                        </div>
                        <div className="md:col-span-2">
                            <span className="text-gray-500">Address:</span> {patient?.address || "-"}
                        </div>
                    </div>
                </Card>

                {/* Admission */}
                <Card>
                    <div className="text-sm font-semibold text-gray-800">Admission</div>
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-700">
                        <div>
                            <span className="text-gray-500">Ward:</span> {(active as any)?.ward?.name || "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">Bed:</span> {(active as any)?.bed?.number || "-"} (
                            {(active as any)?.bed?.status || "-"})
                        </div>
                        <div>
                            <span className="text-gray-500">Status:</span> {(active as any)?.status || "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">Admitted at:</span>{" "}
                            {(active as any)?.admitted_at
                                ? new Date((active as any).admitted_at).toLocaleString()
                                : "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">Discharged at:</span>{" "}
                            {(active as any)?.discharged_at
                                ? new Date((active as any).discharged_at).toLocaleString()
                                : "-"}
                        </div>
                    </div>
                </Card>

                {/* Vitals / Triage */}
                <Card>
                    <div className="text-sm font-semibold text-gray-800">Vitals / Triage</div>
                    <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-sm text-gray-700">
                        <div>
                            <span className="text-gray-500">Temp:</span> {triage?.temperature ?? "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">BP:</span> {triage?.bp_systolic ?? "-"} /{" "}
                            {triage?.bp_diastolic ?? "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">Pulse:</span> {triage?.pulse ?? "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">SpO₂:</span> {triage?.spo2 ?? "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">RR:</span> {triage?.resp_rate ?? "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">Weight:</span> {triage?.weight_kg ?? "-"}
                        </div>
                        <div>
                            <span className="text-gray-500">Height:</span> {triage?.height_cm ?? "-"}
                        </div>
                    </div>

                    <div className="mt-3 text-sm text-gray-700">
                        <div>
                            <span className="text-gray-500">Chief complaint:</span>{" "}
                            {triage?.chief_complaint || "-"}
                        </div>
                        <div className="mt-1">
                            <span className="text-gray-500">Triage notes:</span> {triage?.notes || "-"}
                        </div>
                    </div>
                </Card>

                {/* Doctor notes */}
                <Card>
                    <div className="text-sm font-semibold text-gray-800">Doctor notes</div>

                    {loadingNotes && <div className="text-sm text-gray-500 mt-2">Loading notes...</div>}

                    {!loadingNotes && doctorNotes.length === 0 && (
                        <div className="text-sm text-gray-600 mt-2">No doctor notes found for this visit.</div>
                    )}

                    {!loadingNotes && doctorNotes.length > 0 && (
                        <div className="mt-3 space-y-3">
                            {(doctorNotes as any[]).map((n: any) => (
                                <div key={n.id} className="rounded-xl border border-gray-200 p-3">
                                    <div className="flex items-center justify-between">
                                        <div className="text-sm font-semibold text-gray-700">
                                            {fullName(n?.doctor)}
                                        </div>
                                        <div className="text-xs text-gray-500">
                                            {n?.created_at ? new Date(n.created_at).toLocaleString() : "-"}
                                        </div>
                                    </div>

                                    <div className="mt-2 grid grid-cols-1 gap-2 text-sm text-gray-700">
                                        <div>
                                            <span className="text-gray-500">Complaint:</span> {n?.complaint || "-"}
                                        </div>
                                        <div>
                                            <span className="text-gray-500">Assessment:</span> {n?.assessment || "-"}
                                        </div>
                                        <div>
                                            <span className="text-gray-500">Diagnosis:</span> {n?.diagnosis || "-"}
                                        </div>
                                        <div>
                                            <span className="text-gray-500">Plan:</span> {n?.plan || "-"}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>

                {/* Nursing notes */}
                <Card>
                    <div className="text-sm font-semibold text-gray-800">Nursing notes</div>

                    {loadingNotes && <div className="text-sm text-gray-500 mt-2">Loading notes...</div>}

                    {!loadingNotes && nursingNotes.length === 0 && (
                        <div className="text-sm text-gray-600 mt-2">No nursing notes found for this admission.</div>
                    )}

                    {!loadingNotes && nursingNotes.length > 0 && (
                        <div className="mt-3 space-y-3">
                            {(nursingNotes as any[]).map((n: any) => (
                                <div key={n.id} className="rounded-xl border border-gray-200 p-3">
                                    <div className="flex items-center justify-between">
                                        <div className="text-sm font-semibold text-gray-700">
                                            {n?.nurse?.username || n?.nurse?.id || "-"}
                                        </div>
                                        <div className="text-xs text-gray-500">
                                            {n?.created_at ? new Date(n.created_at).toLocaleString() : "-"}
                                        </div>
                                    </div>

                                    {n?.vitals && (
                                        <div className="mt-2 text-xs text-gray-500 whitespace-pre-wrap">
                                            <span className="font-semibold text-gray-600">Vitals:</span>{" "}
                                            {typeof n.vitals === "string"
                                                ? n.vitals
                                                : JSON.stringify(n.vitals, null, 2)}
                                        </div>
                                    )}

                                    <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-gray-700">
                                        <div>
                                            <span className="text-gray-500">Observation:</span>{" "}
                                            {n?.observation || "-"}
                                        </div>
                                        <div>
                                            <span className="text-gray-500">Intervention:</span>{" "}
                                            {n?.intervention || "-"}
                                        </div>
                                        <div>
                                            <span className="text-gray-500">Progress:</span> {n?.progress || "-"}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>

                {/* Orders (by visit) */}
                <Card>
                    <div className="text-sm font-semibold text-gray-800">Orders</div>

                    {ordersLoading && <div className="text-sm text-gray-500 mt-2">Loading orders...</div>}

                    {!ordersLoading && orders.length === 0 && (
                        <div className="text-sm text-gray-600 mt-2">No orders found for this visit.</div>
                    )}

                    {!ordersLoading && orders.length > 0 && (
                        <div className="overflow-auto mt-3">
                            <table className="min-w-full text-sm">
                                <thead className="text-left text-gray-500">
                                <tr>
                                    <th className="p-2">Type</th>
                                    <th className="p-2">Status</th>
                                    <th className="p-2">Items</th>
                                    <th className="p-2">Total</th>
                                    <th className="p-2">Created</th>
                                </tr>
                                </thead>
                                <tbody>
                                {(orders as any[]).map((o: any) => {
                                    const total = (o.items || []).reduce(
                                        (sum: number, it: any) =>
                                            sum +
                                            (Number(it.selling_price) || 0) * (Number(it.units) || 0),
                                        0
                                    );

                                    return (
                                        <tr key={o.id} className="border-t">
                                            <td className="p-2">{o.order_type}</td>
                                            <td className="p-2">{o.status}</td>
                                            <td className="p-2">{o.items?.length || 0}</td>
                                            <td className="p-2">KES {total.toLocaleString()}</td>
                                            <td className="p-2 text-xs text-gray-500">
                                                {o.created_at ? new Date(o.created_at).toLocaleString() : "-"}
                                            </td>
                                        </tr>
                                    );
                                })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>
            </div>
        </Modal>
    );
}
