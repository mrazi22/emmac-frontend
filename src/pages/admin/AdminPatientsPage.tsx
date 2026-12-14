import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";

import { PatientsAPI, type Patient } from "../../services/patients.api";
import { VisitsAPI, type Visit } from "../../services/visits.api";
import { TriageAPI, type Triage } from "../../services/triage.api";

const fmt = (iso?: string) => {
    if (!iso) return "-";
    try {
        return new Date(iso).toLocaleString();
    } catch {
        return iso;
    }
};

export default function AdminPatientsPage() {
    const [patients, setPatients] = useState<Patient[]>([]);
    const [visits, setVisits] = useState<Visit[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [q, setQ] = useState("");
    const [selectedPatientId, setSelectedPatientId] = useState<string>("");

    // triage cache per visitId to avoid refetching repeatedly
    const [triageByVisit, setTriageByVisit] = useState<Record<string, Triage[]>>({});
    const [triageLoading, setTriageLoading] = useState<Record<string, boolean>>({});

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const [p, v] = await Promise.all([PatientsAPI.list(), VisitsAPI.list()]);
            setPatients(p);
            setVisits(v);

            if (!selectedPatientId && p.length > 0) {
                setSelectedPatientId(p[0].id);
            }
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load patient data");
            setPatients([]);
            setVisits([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const filteredPatients = useMemo(() => {
        const t = q.trim().toLowerCase();
        if (!t) return patients;
        return patients.filter((p) => {
            const name = `${p.first} ${p.last}`.toLowerCase();
            return (
                name.includes(t) ||
                (p.phone || "").toLowerCase().includes(t) ||
                (p.national_id || "").toLowerCase().includes(t)
            );
        });
    }, [patients, q]);

    const selectedPatient = useMemo(
        () => patients.find((p) => p.id === selectedPatientId),
        [patients, selectedPatientId]
    );

    const patientVisits = useMemo(() => {
        if (!selectedPatientId) return [];
        return visits
            .filter((v) => v?.patient?.id === selectedPatientId)
            .sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
    }, [visits, selectedPatientId]);

    const loadTriageForVisit = async (visitId: string) => {
        // already loaded
        if (triageByVisit[visitId]) return;

        setTriageLoading((m) => ({ ...m, [visitId]: true }));
        setErr(null);
        try {
            const data = await TriageAPI.byVisit(visitId);
            setTriageByVisit((m) => ({ ...m, [visitId]: data }));
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load triage for visit");
        } finally {
            setTriageLoading((m) => ({ ...m, [visitId]: false }));
        }
    };

    return (
        <div className="space-y-6">
            {err && <div className="text-sm text-wa-red">{err}</div>}

            <Card>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold text-wa-dark">Patient Management</h2>
                        <p className="text-sm text-gray-500">
                            View full patient journey: registration → visits → triage.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Input
                            placeholder="Search by name / phone / ID..."
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            className="min-w-[260px]"
                        />
                        <Button variant="ghost" onClick={load} disabled={loading}>
                            {loading ? "Refreshing..." : "Refresh"}
                        </Button>
                    </div>
                </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Patient list */}
                <Card className="lg:col-span-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-700">Patients</h3>
                        <div className="text-xs text-gray-500">
                            {filteredPatients.length} / {patients.length}
                        </div>
                    </div>

                    <div className="mt-3 divide-y">
                        {filteredPatients.length === 0 && (
                            <div className="text-sm text-gray-500 py-6 text-center">No patients found.</div>
                        )}

                        {filteredPatients.map((p) => {
                            const active = p.id === selectedPatientId;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setSelectedPatientId(p.id)}
                                    className={[
                                        "w-full text-left py-3 px-2 rounded-xl transition",
                                        active ? "bg-green-50" : "hover:bg-gray-50",
                                    ].join(" ")}
                                >
                                    <div className="font-medium text-gray-800">
                                        {p.first} {p.last}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        ID: {p.national_id || "-"} • {p.phone || "-"}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </Card>

                {/* Right: Details */}
                <div className="lg:col-span-8 space-y-6">
                    <Card>
                        <h3 className="text-sm font-semibold text-gray-700">Patient Details</h3>

                        {!selectedPatient ? (
                            <div className="text-sm text-gray-500 mt-3">Select a patient to view details.</div>
                        ) : (
                            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                                <div>
                                    <div className="text-xs text-gray-500">Full name</div>
                                    <div className="font-medium text-gray-800">
                                        {selectedPatient.first} {selectedPatient.last}
                                    </div>
                                </div>

                                <div>
                                    <div className="text-xs text-gray-500">Sex</div>
                                    <div className="font-medium text-gray-800">{selectedPatient.sex}</div>
                                </div>

                                <div>
                                    <div className="text-xs text-gray-500">Date of birth</div>
                                    <div className="font-medium text-gray-800">
                                        {fmt(selectedPatient.date_of_birth)}
                                    </div>
                                </div>

                                <div>
                                    <div className="text-xs text-gray-500">National ID</div>
                                    <div className="font-medium text-gray-800">{selectedPatient.national_id}</div>
                                </div>

                                <div>
                                    <div className="text-xs text-gray-500">Phone</div>
                                    <div className="font-medium text-gray-800">{selectedPatient.phone}</div>
                                </div>

                                <div>
                                    <div className="text-xs text-gray-500">Address</div>
                                    <div className="font-medium text-gray-800">{selectedPatient.address}</div>
                                </div>

                                <div className="md:col-span-2">
                                    <div className="text-xs text-gray-500">Created</div>
                                    <div className="font-medium text-gray-800">{fmt(selectedPatient.created_at)}</div>
                                </div>
                            </div>
                        )}
                    </Card>

                    <Card>
                        <h3 className="text-sm font-semibold text-gray-700">Visits</h3>

                        {patientVisits.length === 0 ? (
                            <div className="text-sm text-gray-500 mt-3">No visits for this patient yet.</div>
                        ) : (
                            <div className="mt-4 space-y-3">
                                {patientVisits.map((v) => (
                                    <div key={v.id} className="rounded-xl border border-gray-200 bg-white">
                                        <div className="px-4 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                                            <div>
                                                <div className="font-medium text-gray-800">
                                                    Visit #{v.visit_number}{" "}
                                                    <span className="text-xs text-gray-500 ml-2">{v.status}</span>
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    Created: {fmt(v.created_at)}{" "}
                                                    {v.created_by?.username ? `• By: ${v.created_by.username}` : ""}
                                                </div>
                                            </div>

                                            <Button
                                                variant="ghost"
                                                onClick={() => loadTriageForVisit(v.id)}
                                                disabled={!!triageLoading[v.id]}
                                            >
                                                {triageLoading[v.id] ? "Loading triage..." : "View triage"}
                                            </Button>
                                        </div>

                                        {/* triage section */}
                                        {triageByVisit[v.id] && (
                                            <div className="border-t border-gray-100 px-4 py-3">
                                                {triageByVisit[v.id].length === 0 ? (
                                                    <div className="text-sm text-gray-500">No triage recorded for this visit.</div>
                                                ) : (
                                                    <div className="space-y-3">
                                                        {triageByVisit[v.id].map((t) => (
                                                            <div key={t.id} className="rounded-xl bg-gray-50 border border-gray-100 p-3">
                                                                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                                                                    <div className="text-sm font-medium text-gray-800">
                                                                        Triage • {fmt(t.created_at)}
                                                                    </div>
                                                                    <div className="text-xs text-gray-500">
                                                                        By: {t.recorded_by?.username || t.recorded_by?.email || "-"}
                                                                    </div>
                                                                </div>

                                                                <div className="mt-2 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                                                                    <div><span className="text-gray-500">Temp:</span> {t.temperature ?? "-"}</div>
                                                                    <div><span className="text-gray-500">BP:</span> {t.bp_systolic ?? "-"} / {t.bp_diastolic ?? "-"}</div>
                                                                    <div><span className="text-gray-500">Pulse:</span> {t.pulse ?? "-"}</div>
                                                                    <div><span className="text-gray-500">SpO₂:</span> {t.spo2 ?? "-"}</div>
                                                                    <div><span className="text-gray-500">RR:</span> {t.resp_rate ?? "-"}</div>
                                                                    <div><span className="text-gray-500">Weight:</span> {t.weight_kg ?? "-"}</div>
                                                                    <div><span className="text-gray-500">Height:</span> {t.height_cm ?? "-"}</div>
                                                                </div>

                                                                <div className="mt-3 text-sm">
                                                                    <div className="text-xs text-gray-500">Chief complaint</div>
                                                                    <div className="text-gray-800">{t.chief_complaint}</div>
                                                                </div>

                                                                {t.notes && (
                                                                    <div className="mt-2 text-sm">
                                                                        <div className="text-xs text-gray-500">Notes</div>
                                                                        <div className="text-gray-700">{t.notes}</div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
}
