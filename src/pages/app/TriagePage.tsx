import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { useAuth } from "../../contexts/AuthContext";
import { VisitsAPI, type Visit } from "../../services/visits.api";
import { TriageAPI, type CreateTriageReq, type Triage } from "../../services/triage.api";
import { TicketsAPI, type CreateTicketReq } from "../../services/tickets.api";

const num = (v: string) => {
    const t = v.trim();
    if (!t) return undefined;
    const n = Number(t);
    return Number.isFinite(n) ? n : undefined;
};

const getErrMsg = (e: unknown, fallback: string) => {
    if (typeof e === "object" && e && "response" in e) {
        const r = (e as { response?: { data?: { message?: string } } }).response;
        const msg = r?.data?.message;
        if (msg) return msg;
    }
    if (e instanceof Error && e.message) return e.message;
    return fallback;
};

export default function TriagePage() {
    const { auth } = useAuth();
    const [sp] = useSearchParams();
    const nav = useNavigate();

    const [visits, setVisits] = useState<Visit[]>([]);
    const [selectedVisitId, setSelectedVisitId] = useState<string>("");

    const [triageList, setTriageList] = useState<Triage[]>([]);
    const [loadingVisits, setLoadingVisits] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadingTriage, setLoadingTriage] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    // form fields as strings for easy typing
    const [temperature, setTemperature] = useState("");
    const [bpSys, setBpSys] = useState("");
    const [bpDia, setBpDia] = useState("");
    const [pulse, setPulse] = useState("");
    const [respRate, setRespRate] = useState("");
    const [spo2, setSpo2] = useState("");
    const [weightKg, setWeightKg] = useState("");
    const [heightCm, setHeightCm] = useState("");
    const [complaint, setComplaint] = useState("");
    const [notes, setNotes] = useState("");

    // ----------------------------
    // ✅ Mandatory Ticket Modal State
    // ----------------------------
    const [ticketOpen, setTicketOpen] = useState(false);
    const [ticketMandatory, setTicketMandatory] = useState(false);
    const [creatingTicket, setCreatingTicket] = useState(false);
    const [createdTriage, setCreatedTriage] = useState<Triage | null>(null);

    // ticket form fields
    const [ticketNo, setTicketNo] = useState("");
    const [ticketDept, setTicketDept] = useState("OPD");
    const [ticketPriority, setTicketPriority] = useState<"emergency" | "urgent" | "normal">("normal");
    const [ticketStatus, setTicketStatus] = useState<"queued" | "in_progress" | "completed">("queued");

    const genTicketNo = () => {
        const suffix = String(Date.now()).slice(-5);
        return `T-${suffix}`;
    };

    useEffect(() => {
        const visitId = sp.get("visitId");
        if (visitId) setSelectedVisitId(visitId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const triageEligibleVisits = useMemo(() => {
        return visits.filter((v) => v.status === "REGISTERED");
    }, [visits]);

    const selectedVisit = useMemo(() => {
        return visits.find((v) => v.id === selectedVisitId);
    }, [visits, selectedVisitId]);

    const loadVisits = async () => {
        setErr(null);
        setLoadingVisits(true);
        try {
            const data = await VisitsAPI.list();
            setVisits(data);

            // default select: URL param > existing selection > first eligible
            setSelectedVisitId((prev) => {
                if (prev) return prev;
                const eligible = data.filter((v) => v.status === "REGISTERED");
                return eligible[0]?.id || "";
            });
        } catch (e: unknown) {
            setErr(getErrMsg(e, "Failed to load visits"));
            setVisits([]);
        } finally {
            setLoadingVisits(false);
        }
    };

    const loadTriage = async () => {
        setErr(null);
        setLoadingTriage(true);
        try {
            const data = selectedVisitId
                ? await TriageAPI.byVisit(selectedVisitId)
                : await TriageAPI.list();
            setTriageList(data);
        } catch (e: unknown) {
            setErr(getErrMsg(e, "Failed to load triage records"));
            setTriageList([]);
        } finally {
            setLoadingTriage(false);
        }
    };

    useEffect(() => {
        loadVisits();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (selectedVisitId) loadTriage();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedVisitId]);

    const resetForm = () => {
        setTemperature("");
        setBpSys("");
        setBpDia("");
        setPulse("");
        setRespRate("");
        setSpo2("");
        setWeightKg("");
        setHeightCm("");
        setComplaint("");
        setNotes("");
    };

    const openMandatoryTicketModal = (triage: Triage) => {
        setCreatedTriage(triage);

        // prefill ticket fields
        setTicketNo(genTicketNo());
        setTicketDept("OPD");
        setTicketPriority("normal");
        setTicketStatus("queued");

        // open and lock it
        setTicketMandatory(true);
        setTicketOpen(true);
    };

    const createTicketFromTriage = async () => {
        if (!createdTriage) {
            setErr("No triage record found to attach ticket.");
            return;
        }

        if (!ticketNo.trim()) {
            setErr("Ticket number is required.");
            return;
        }

        setErr(null);
        setCreatingTicket(true);

        try {
            const payload: CreateTicketReq = {
                triage: createdTriage.id,
                ticket_no: ticketNo.trim(),
                status: ticketStatus,
                priority: ticketPriority,
                department: ticketDept.trim() || "OPD",
            };

            await TicketsAPI.create(payload);

            // ✅ unlock and close
            setTicketMandatory(false);
            setTicketOpen(false);
            setCreatedTriage(null);

            // refresh pages data
            await loadVisits();
            await loadTriage();

            // optional: send nurse straight to tickets page
            // nav("/app/tickets");
        } catch (e: unknown) {
            setErr(getErrMsg(e, "Failed to create ticket"));
        } finally {
            setCreatingTicket(false);
        }
    };

    const saveTriage = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);

        if (!selectedVisitId) {
            setErr("Please select a visit.");
            return;
        }
        if (!complaint.trim()) {
            setErr("Chief complaint is required.");
            return;
        }
        if (!auth?.user?.id) {
            setErr("You are not logged in.");
            return;
        }

        const payload: CreateTriageReq = {
            visit: selectedVisitId,
            recorded_by: auth.user.id,
            chief_complaint: complaint.trim(),
            notes: notes.trim() || undefined,

            temperature: num(temperature),
            bp_systolic: num(bpSys),
            bp_diastolic: num(bpDia),
            pulse: num(pulse),
            resp_rate: num(respRate),
            spo2: num(spo2),
            weight_kg: num(weightKg),
            height_cm: num(heightCm),
        };

        setSaving(true);
        try {
            const triage = await TriageAPI.create(payload);

            // ✅ update visit to TRIAGED
            await VisitsAPI.update(selectedVisitId, { status: "TRIAGED" });

            resetForm();
            await loadVisits();
            await loadTriage();

            // ✅ mandatory ticket creation
            openMandatoryTicketModal(triage);
        } catch (e: unknown) {
            setErr(getErrMsg(e, "Failed to save triage"));
        } finally {
            setSaving(false);
        }
    };

    const formatWhen = (iso: string) => {
        try {
            return new Date(iso).toLocaleString();
        } catch {
            return iso;
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <Card>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold text-wa-dark">Triage</h2>
                        <p className="text-sm text-gray-500">Record and review triage for visits.</p>
                    </div>

                    <div className="flex items-center gap-2">
                        <select
                            className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white min-w-[320px]"
                            value={selectedVisitId}
                            onChange={(e) => setSelectedVisitId(e.target.value)}
                            disabled={loadingVisits || ticketMandatory} // ✅ lock while mandatory ticket modal is pending
                        >
                            {triageEligibleVisits.length === 0 ? (
                                <option value="">No REGISTERED visits found</option>
                            ) : (
                                triageEligibleVisits.map((v) => (
                                    <option key={v.id} value={v.id}>
                                        {v.visit_number} — {v.patient?.first} {v.patient?.last} — {v.status}
                                    </option>
                                ))
                            )}
                        </select>

                        <Button variant="ghost" onClick={loadVisits} disabled={loadingVisits || ticketMandatory}>
                            {loadingVisits ? "Refreshing..." : "Refresh"}
                        </Button>

                        <Button
                            variant="ghost"
                            onClick={() => nav("/app/visits")}
                            disabled={saving || loadingVisits || ticketMandatory}
                        >
                            Back to Visits
                        </Button>
                    </div>
                </div>

                {selectedVisit && (
                    <div className="mt-3 text-xs text-gray-500">
                        Selected visit:{" "}
                        <span className="font-medium text-gray-700">{selectedVisit.visit_number}</span>{" "}
                        • Patient:{" "}
                        <span className="font-medium text-gray-700">
                            {selectedVisit.patient?.first} {selectedVisit.patient?.last}
                        </span>
                    </div>
                )}

                {err && <div className="mt-3 text-sm text-wa-red">{err}</div>}
            </Card>

            {/* Record triage */}
            <Card>
                <h3 className="text-sm font-semibold text-gray-700">Record triage</h3>

                <form onSubmit={saveTriage} className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label className="text-xs text-gray-600">Temperature (°C)</label>
                            <Input
                                value={temperature}
                                onChange={(e) => setTemperature(e.target.value)}
                                placeholder="e.g. 38.2"
                                disabled={ticketMandatory}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">BP Systolic (mmHg)</label>
                            <Input
                                value={bpSys}
                                onChange={(e) => setBpSys(e.target.value)}
                                placeholder="e.g. 135"
                                disabled={ticketMandatory}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">BP Diastolic (mmHg)</label>
                            <Input
                                value={bpDia}
                                onChange={(e) => setBpDia(e.target.value)}
                                placeholder="e.g. 85"
                                disabled={ticketMandatory}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Pulse (bpm)</label>
                            <Input
                                value={pulse}
                                onChange={(e) => setPulse(e.target.value)}
                                placeholder="e.g. 88"
                                disabled={ticketMandatory}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Respiratory rate (breaths/min)</label>
                            <Input
                                value={respRate}
                                onChange={(e) => setRespRate(e.target.value)}
                                placeholder="e.g. 20"
                                disabled={ticketMandatory}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">SpO₂ (%)</label>
                            <Input
                                value={spo2}
                                onChange={(e) => setSpo2(e.target.value)}
                                placeholder="e.g. 96.5"
                                disabled={ticketMandatory}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Weight (kg)</label>
                            <Input
                                value={weightKg}
                                onChange={(e) => setWeightKg(e.target.value)}
                                placeholder="e.g. 72.5"
                                disabled={ticketMandatory}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Height (cm)</label>
                            <Input
                                value={heightCm}
                                onChange={(e) => setHeightCm(e.target.value)}
                                placeholder="e.g. 175"
                                disabled={ticketMandatory}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                        <div>
                            <label className="text-xs text-gray-600">Chief complaint *</label>
                            <Input
                                value={complaint}
                                onChange={(e) => setComplaint(e.target.value)}
                                placeholder="Describe the main complaint..."
                                disabled={ticketMandatory}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Notes</label>
                            <Input
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Optional notes..."
                                disabled={ticketMandatory}
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <Button type="submit" disabled={saving || !selectedVisitId || ticketMandatory}>
                            {saving ? "Saving..." : "Save triage"}
                        </Button>
                        <Button type="button" variant="ghost" onClick={resetForm} disabled={saving || ticketMandatory}>
                            Clear
                        </Button>
                    </div>
                </form>
            </Card>

            {/* Triage records */}
            <Card>
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-gray-700">Triage records</h3>
                    <Button variant="ghost" onClick={loadTriage} disabled={loadingTriage || ticketMandatory}>
                        {loadingTriage ? "Loading..." : "Refresh"}
                    </Button>
                </div>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Visit #</th>
                            <th className="p-2">Patient</th>
                            <th className="p-2">Temp</th>
                            <th className="p-2">BP</th>
                            <th className="p-2">Pulse</th>
                            <th className="p-2">SpO₂</th>
                            <th className="p-2">Complaint</th>
                            <th className="p-2">Recorded</th>
                        </tr>
                        </thead>

                        <tbody>
                        {loadingTriage && (
                            <tr>
                                <td colSpan={8} className="p-4 text-center text-gray-500">
                                    Loading triage...
                                </td>
                            </tr>
                        )}

                        {!loadingTriage && triageList.length === 0 && (
                            <tr>
                                <td colSpan={8} className="p-4 text-center text-gray-500">
                                    No triage records found for this visit.
                                </td>
                            </tr>
                        )}

                        {!loadingTriage &&
                            triageList.map((t) => (
                                <tr key={t.id} className="border-t">
                                    <td className="p-2">{t.visit?.visit_number}</td>
                                    <td className="p-2">
                                        {t.visit?.patient?.first} {t.visit?.patient?.last}
                                    </td>
                                    <td className="p-2">{t.temperature ?? "-"}</td>
                                    <td className="p-2">
                                        {t.bp_systolic ?? "-"} / {t.bp_diastolic ?? "-"}
                                    </td>
                                    <td className="p-2">{t.pulse ?? "-"}</td>
                                    <td className="p-2">{t.spo2 ?? "-"}</td>
                                    <td className="p-2">{t.chief_complaint}</td>
                                    <td className="p-2 text-xs text-gray-500">{formatWhen(t.created_at)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* ✅ Mandatory Ticket Creation Modal */}
            <Modal
                open={ticketOpen}
                title="Create ticket (Required)"
                onClose={() => {
                    // ✅ Block closing while mandatory
                    if (ticketMandatory) return;
                    setTicketOpen(false);
                }}
            >
                <div className="space-y-4">
                    {createdTriage && (
                        <Card>
                            <div className="text-sm font-semibold text-gray-700">Triage summary</div>
                            <div className="mt-2 text-sm text-gray-700">
                                <div>
                                    <span className="text-gray-500">Visit:</span> {createdTriage.visit?.visit_number}
                                </div>
                                <div>
                                    <span className="text-gray-500">Patient:</span>{" "}
                                    {createdTriage.visit?.patient?.first} {createdTriage.visit?.patient?.last}
                                </div>
                                <div>
                                    <span className="text-gray-500">Chief complaint:</span> {createdTriage.chief_complaint}
                                </div>
                            </div>
                        </Card>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs text-gray-600">Ticket #</label>
                            <Input value={ticketNo} onChange={(e) => setTicketNo(e.target.value)} />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Department</label>
                            <Input value={ticketDept} onChange={(e) => setTicketDept(e.target.value)} placeholder="OPD" />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Priority</label>
                            <select
                                className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white w-full"
                                value={ticketPriority}
                                onChange={(e) => setTicketPriority(e.target.value as any)}
                            >
                                <option value="normal">normal</option>
                                <option value="urgent">urgent</option>
                                <option value="emergency">emergency</option>
                            </select>
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Status</label>
                            <select
                                className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white w-full"
                                value={ticketStatus}
                                onChange={(e) => setTicketStatus(e.target.value as any)}
                            >
                                <option value="queued">queued</option>
                                <option value="in_progress">in_progress</option>
                                <option value="completed">completed</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button onClick={createTicketFromTriage} disabled={creatingTicket}>
                            {creatingTicket ? "Creating..." : "Create ticket"}
                        </Button>
                    </div>

                    <div className="text-xs text-gray-500">
                        You must create a ticket to place the patient in the doctor queue.
                    </div>
                </div>
            </Modal>
        </div>
    );
}
