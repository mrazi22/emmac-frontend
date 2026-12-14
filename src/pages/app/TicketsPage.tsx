// pages/app/TicketsPage.tsx
import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { useAuth } from "../../contexts/AuthContext";
import { useNavigate } from "react-router-dom";

import { TicketsAPI, type Ticket } from "../../services/tickets.api";

const who = (u?: any) =>
    u?.username || u?.email || [u?.first, u?.last].filter(Boolean).join(" ") || "-";

export default function TicketsPage() {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};
    const navigate = useNavigate();

    const canView = !!perms["tickets.view"];
    const canUpdate = !!perms["tickets.update"]; // used to "pick/start"

    const myId = auth?.user?.id;

    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [tab, setTab] = useState<"QUEUE" | "MINE">("QUEUE");

    const [open, setOpen] = useState(false);
    const [active, setActive] = useState<Ticket | null>(null);

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const data = await TicketsAPI.list();
            setTickets(Array.isArray(data) ? data : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load tickets");
            setTickets([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (canView) load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    const rows = useMemo(() => {
        if (tab === "QUEUE") {
            return tickets.filter((t) => (t.status || "").toLowerCase() === "queued");
        }
        return tickets.filter((t) => t.picked_by?.id === myId);
    }, [tickets, tab, myId]);

    const openTicketModal = (t: Ticket) => {
        setActive(t);
        setOpen(true);
    };

    const pickTicket = async (t: Ticket) => {
        if (!auth?.user?.id) return;
        if (!canUpdate) {
            setErr("You don’t have permission to pick tickets.");
            return;
        }

        setErr(null);
        try {
            await TicketsAPI.update(t.id, {
                status: "in_progress",
                picked_by: auth.user.id,
                picked_at: new Date().toISOString(),
            });

            // refresh state then navigate
            await load();
            navigate(`/app/doctor-notes?ticket=${t.id}`);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to pick ticket");
        }
    };

    const goToDoctorNotes = (t: Ticket) => {
        // enforce ownership: only picked_by me can open notes
        if (t.picked_by?.id !== myId) {
            setErr("Access denied: this ticket is not assigned to you.");
            return;
        }
        navigate(`/app/doctor-notes?ticket=${t.id}`);
    };

    if (!canView) {
        return (
            <Card>
                <div className="text-sm text-gray-600">You don’t have access to view tickets.</div>
            </Card>
        );
    }

    const isMine = !!active && active.picked_by?.id === myId;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Tickets</div>
                    <div className="text-xs text-gray-500">
                        Pick a ticket → review triage → continue to Doctor Notes.
                    </div>
                </div>
                <Button variant="ghost" onClick={load} disabled={loading}>
                    {loading ? "Refreshing..." : "Refresh"}
                </Button>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            <Card>
                <div className="flex items-center gap-2">
                    <Button variant={tab === "QUEUE" ? "primary" : "ghost"} onClick={() => setTab("QUEUE")}>
                        Queue
                    </Button>
                    <Button variant={tab === "MINE" ? "primary" : "ghost"} onClick={() => setTab("MINE")}>
                        My tickets
                    </Button>
                </div>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Ticket #</th>
                            <th className="p-2">Patient</th>
                            <th className="p-2">Visit #</th>
                            <th className="p-2">Priority</th>
                            <th className="p-2">Dept</th>
                            <th className="p-2">Status</th>
                            <th className="p-2">Picked by</th>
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
                                    No tickets found.
                                </td>
                            </tr>
                        )}

                        {!loading &&
                            rows.map((t) => {
                                const mine = t.picked_by?.id === myId;
                                const isQueued = (t.status || "").toLowerCase() === "queued";

                                return (
                                    <tr key={t.id} className="border-t">
                                        <td className="p-2 font-medium">{t.ticket_no}</td>
                                        <td className="p-2">
                                            {t.triage?.visit?.patient?.first} {t.triage?.visit?.patient?.last}
                                        </td>
                                        <td className="p-2">{t.triage?.visit?.visit_number}</td>
                                        <td className="p-2">{t.priority}</td>
                                        <td className="p-2">{t.department}</td>
                                        <td className="p-2">{t.status}</td>
                                        <td className="p-2">
                                            {t.picked_by ? who(t.picked_by) : <span className="text-gray-400">—</span>}
                                        </td>
                                        <td className="p-2">
                                            <div className="flex items-center gap-2">
                                                <Button variant="ghost" onClick={() => openTicketModal(t)}>
                                                    Open
                                                </Button>

                                                {/* If queued, allow Start (pick + redirect) */}
                                                {tab === "QUEUE" && isQueued && canUpdate && !t.picked_by && (
                                                    <Button onClick={() => pickTicket(t)}>Start</Button>
                                                )}

                                                {/* If already mine, allow continue */}
                                                {tab === "MINE" && mine && (
                                                    <Button onClick={() => goToDoctorNotes(t)}>Continue</Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </Card>

            <Modal open={open} title="Ticket details" onClose={() => setOpen(false)}>
                {!active ? null : (
                    <div className="space-y-6">
                        {/* Patient summary */}
                        <Card>
                            <div className="text-sm font-semibold text-gray-700">Patient summary</div>
                            <div className="mt-3 text-sm text-gray-700 grid grid-cols-1 md:grid-cols-2 gap-2">
                                <div>
                                    <span className="text-gray-500">Name:</span>{" "}
                                    {active.triage.visit.patient.first} {active.triage.visit.patient.last}
                                </div>
                                <div>
                                    <span className="text-gray-500">Patient No:</span>{" "}
                                    {active.triage.visit.patient.patient_no || "-"}
                                </div>
                                <div>
                                    <span className="text-gray-500">Sex:</span> {active.triage.visit.patient.sex || "-"}
                                </div>
                                <div>
                                    <span className="text-gray-500">DOB:</span>{" "}
                                    {active.triage.visit.patient.date_of_birth
                                        ? new Date(active.triage.visit.patient.date_of_birth).toLocaleDateString()
                                        : "-"}
                                </div>
                                <div>
                                    <span className="text-gray-500">Phone:</span> {active.triage.visit.patient.phone || "-"}
                                </div>
                                <div>
                                    <span className="text-gray-500">National ID:</span>{" "}
                                    {active.triage.visit.patient.national_id || "-"}
                                </div>
                                <div className="md:col-span-2">
                                    <span className="text-gray-500">Address:</span> {active.triage.visit.patient.address || "-"}
                                </div>
                            </div>
                        </Card>

                        {/* Triage summary */}
                        <Card>
                            <div className="text-sm font-semibold text-gray-700">Triage</div>
                            <div className="mt-3 text-sm text-gray-700 grid grid-cols-2 md:grid-cols-4 gap-2">
                                <div>
                                    <span className="text-gray-500">Temp:</span> {active.triage.temperature ?? "-"}
                                </div>
                                <div>
                                    <span className="text-gray-500">BP:</span> {active.triage.bp_systolic ?? "-"} /{" "}
                                    {active.triage.bp_diastolic ?? "-"}
                                </div>
                                <div>
                                    <span className="text-gray-500">Pulse:</span> {active.triage.pulse ?? "-"}
                                </div>
                                <div>
                                    <span className="text-gray-500">SpO₂:</span> {active.triage.spo2 ?? "-"}
                                </div>
                            </div>

                            <div className="mt-3 text-sm">
                                <div>
                                    <span className="text-gray-500">Chief complaint:</span>{" "}
                                    {active.triage.chief_complaint || "-"}
                                </div>
                                <div className="mt-1">
                                    <span className="text-gray-500">Triage notes:</span> {active.triage.notes || "-"}
                                </div>
                            </div>
                        </Card>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-2">
                            {/* If mine -> open Doctor Notes */}
                            {isMine && (
                                <Button
                                    variant="primary"
                                    onClick={() => navigate(`/app/doctor-notes?ticket=${active.id}`)}
                                >
                                    Open Doctor Notes
                                </Button>
                            )}

                            {/* If not mine and not picked -> Start & Open */}
                            {!isMine && canUpdate && !active.picked_by && (
                                <Button
                                    onClick={async () => {
                                        await pickTicket(active);
                                    }}
                                >
                                    Start & Open Doctor Notes
                                </Button>
                            )}

                            {/* If picked by someone else -> deny */}
                            {!isMine && !!active.picked_by && (
                                <div className="text-xs text-gray-500">
                                    This ticket is already picked by <b>{who(active.picked_by)}</b>.
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
