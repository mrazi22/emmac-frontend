// src/pages/app/DoctorNotesPage.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { useAuth } from "../../contexts/AuthContext";

import { TicketsAPI, type Ticket } from "../../services/tickets.api";
import { NotesAPI, type ClinicalNote } from "../../services/notes.api";
import { OrdersAPI, type Order, type LabOrderInput } from "../../services/orders.api";
import { CatalogAPI } from "../../services/catalog.api";

/* ---------- helpers ---------- */

const who = (u?: any) =>
    u?.username || u?.email || [u?.first, u?.last].filter(Boolean).join(" ") || "-";

const Textarea = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
    <textarea
        {...props}
        className={`w-full min-h-[90px] rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-200 ${
            (props as any)?.className || ""
        }`}
    />
);

const AdmitBadge = ({ status }: { status?: string }) => {
    if (!status) return null;

    const s = String(status || "").toLowerCase();
    const tone =
        s === "admitted"
            ? "bg-green-100 text-green-800"
            : s === "requested" || s === "pending"
                ? "bg-yellow-100 text-yellow-800"
                : s === "rejected"
                    ? "bg-red-100 text-red-800"
                    : "bg-gray-100 text-gray-700";

    return <span className={`px-2 py-1 rounded-lg text-xs font-medium ${tone}`}>{String(status).toUpperCase()}</span>;
};

const num = (n: any) => {
    const x = Number(n);
    return Number.isFinite(x) ? x : 0;
};

const normOrderType = (t: string) => String(t || "").trim().toLowerCase(); // pharmacy|lab|radiology|procedure

const calcTotal = (o: any) => {
    const items = Array.isArray(o?.items) ? o.items : [];
    return items.reduce((sum: number, it: any) => {
        const units = Math.max(1, Number(it.units || 1) || 1);
        const price = Number(it.selling_price ?? it.unit_price ?? 0) || 0;
        return sum + units * price;
    }, 0);
};

/* ---------- date helpers (picked_at = when doctor saw them) ---------- */

const toDateKeyLocal = (d: Date) => {
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
};

const parseDateSafe = (v: any) => {
    const t = new Date(v || 0).getTime();
    return Number.isFinite(t) && t > 0 ? new Date(t) : null;
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

const addDays = (d: Date, n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
};

type DayFilter = "today" | "yesterday" | "this_week" | "custom" | "all";

function inRange(dt: Date, from: Date, to: Date) {
    const t = dt.getTime();
    return t >= from.getTime() && t <= to.getTime();
}

export default function DoctorNotesPage() {
    const { auth } = useAuth();
    const myId = auth?.user?.id;

    const perms = auth?.user?.permissions || {};
    const canView = !!perms["notes.view"];
    const canCreateNote = !!perms["notes.create"];
    const canCreateOrder = !!perms["orders.create"];

    const [params] = useSearchParams();
    const ticketFromQuery = params.get("ticket");

    /* ---------- state ---------- */

    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [activeId, setActiveId] = useState<string | null>(null);

    const [notes, setNotes] = useState<ClinicalNote[]>([]);
    const [visitOrders, setVisitOrders] = useState<Order[]>([]);
    const [catalog, setCatalog] = useState<any[]>([]);

    const [loadingTickets, setLoadingTickets] = useState(false);
    const [loadingWorkspace, setLoadingWorkspace] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    // note form
    const [complaint, setComplaint] = useState("");
    const [assessment, setAssessment] = useState("");
    const [diagnosis, setDiagnosis] = useState("");
    const [plan, setPlan] = useState("");
    const [savingNote, setSavingNote] = useState(false);

    // admission request on note
    const [admitRequested, setAdmitRequested] = useState(false);
    const [admitReason, setAdmitReason] = useState("");

    // order modal
    const [orderOpen, setOrderOpen] = useState(false);

    // ✅ only Pharmacy or Lab for now (queues exist)
    const [orderType, setOrderType] = useState<"pharmacy" | "lab">("pharmacy");
    const [orderNotes, setOrderNotes] = useState("");

    // lab-specific options
    const [labPriority, setLabPriority] = useState<"routine" | "urgent">("routine");

    // category filter
    const [category, setCategory] = useState<string>("");

    // multiple items (price NOT editable)
    const [items, setItems] = useState<Array<{ id: string; units: number }>>([]);
    const [savingOrder, setSavingOrder] = useState(false);

    // insurance toggle (kept same)
    const [insured, setInsured] = useState(false);
    const [insProvider, setInsProvider] = useState("SHA");
    const [insCategory, setInsCategory] = useState("outpatient");

    // ✅ View Result modal (doctor view)
    const [viewResultOpen, setViewResultOpen] = useState(false);
    const [viewLab, setViewLab] = useState<any>(null);

    // ✅ Date filter (based ONLY on picked_at)
    const [dayFilter, setDayFilter] = useState<DayFilter>("today");
    const [customFrom, setCustomFrom] = useState<string>(() => toDateKeyLocal(new Date()));
    const [customTo, setCustomTo] = useState<string>(() => toDateKeyLocal(new Date()));

    const openViewResult = (lab: any) => {
        setViewLab(lab);
        setViewResultOpen(true);
    };

    /* ---------- memo: derive "seen time" (picked_at only) ---------- */

    const ticketSeenAt = (t: any) => parseDateSafe((t as any)?.picked_at);

    const dateWindow = useMemo(() => {
        const now = new Date();

        if (dayFilter === "all") {
            return { from: new Date(0), to: new Date(8640000000000000) };
        }

        if (dayFilter === "today") {
            return { from: startOfDay(now), to: endOfDay(now) };
        }

        if (dayFilter === "yesterday") {
            const y = addDays(now, -1);
            return { from: startOfDay(y), to: endOfDay(y) };
        }

        if (dayFilter === "this_week") {
            // week starts Monday
            const dow = now.getDay(); // 0=Sun..6=Sat
            const mondayOffset = (dow + 6) % 7;
            const monday = addDays(startOfDay(now), -mondayOffset);
            return { from: monday, to: endOfDay(now) };
        }

        // custom
        const f = new Date(`${customFrom}T00:00:00`);
        const t = new Date(`${customTo}T23:59:59`);
        return { from: f, to: t };
    }, [dayFilter, customFrom, customTo]);

    /* ---------- memo: ownership + filtered tickets ---------- */

    const myTicketsAll = useMemo(() => {
        if (!myId) return [];
        return tickets.filter((t: any) => t.picked_by?.id === myId);
    }, [tickets, myId]);

    const myTickets = useMemo(() => {
        // Important: only count tickets that have picked_at
        return myTicketsAll.filter((t: any) => {
            const seen = ticketSeenAt(t);
            if (!seen) return false;
            return inRange(seen, dateWindow.from, dateWindow.to);
        });
    }, [myTicketsAll, dateWindow]); // ticketSeenAt is stable function

    // Keep selection valid when filter changes
    useEffect(() => {
        if (activeId && !myTickets.some((t: any) => t.id === activeId)) {
            setActiveId(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dayFilter, customFrom, customTo, myTickets.length]);

    const activeTicket: Ticket | null = useMemo(() => {
        if (myTickets.length === 0) return null;

        if (ticketFromQuery) {
            const found = myTickets.find((t: any) => t.id === ticketFromQuery);
            if (found) return found;
        }

        if (activeId) {
            const found = myTickets.find((t: any) => t.id === activeId);
            if (found) return found;
        }

        return myTickets[0];
    }, [myTickets, ticketFromQuery, activeId]);

    const patient = useMemo(() => (activeTicket as any)?.triage?.visit?.patient ?? null, [activeTicket]);
    const triage = useMemo(() => (activeTicket as any)?.triage ?? null, [activeTicket]);
    const visitId = useMemo(() => (activeTicket as any)?.triage?.visit?.id || "", [activeTicket]);

    /* ---------- ✅ completed lab rows helper ---------- */

    const completedLabRows = useMemo(() => {
        const rows: Array<{ order: any; lab: any }> = [];

        (visitOrders || []).forEach((o: any) => {
            if (normOrderType(o?.order_type) !== "lab") return;
            const labOrders = Array.isArray(o?.lab_orders) ? o.lab_orders : [];
            labOrders.forEach((lo: any) => {
                if (String(lo?.status || "").toLowerCase() === "completed") {
                    rows.push({ order: o, lab: lo });
                }
            });
        });

        rows.sort((a, b) => {
            const ta = new Date(a.lab?.completed_at || a.lab?.ordered_at || 0).getTime();
            const tb = new Date(b.lab?.completed_at || b.lab?.ordered_at || 0).getTime();
            return tb - ta;
        });

        return rows;
    }, [visitOrders]);

    /* ---------- preload insurance from patient registration ---------- */
    useEffect(() => {
        const pIns = (patient as any)?.insurance;
        if (!pIns) {
            setInsured(false);
            setInsProvider("SHA");
            setInsCategory("outpatient");
            return;
        }

        const provider = String(pIns.provider || "SHA");
        const cat = String(pIns.category || "outpatient");
        const status = String(pIns.status || "").toLowerCase();

        const isIns = !!provider && status !== "not_required";
        setInsured(isIns);
        setInsProvider(provider);
        setInsCategory(cat);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [patient?.id]);

    /* ---------- data loading ---------- */

    const loadTickets = async () => {
        if (!myId) return;
        setLoadingTickets(true);
        setErr(null);

        try {
            const all = await TicketsAPI.list();
            setTickets(Array.isArray(all) ? all : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load tickets");
            setTickets([]);
        } finally {
            setLoadingTickets(false);
        }
    };

    const loadCatalog = async () => {
        try {
            const data = await CatalogAPI.list();
            setCatalog(Array.isArray(data) ? data : []);
        } catch {
            setCatalog([]);
        }
    };

    const loadWorkspace = async (t: Ticket) => {
        if (!myId) return;

        setLoadingWorkspace(true);
        setErr(null);

        try {
            const vid = (t as any)?.triage?.visit?.id;
            if (!vid) throw new Error("Ticket has no visit attached.");

            const [allNotes, ordersForVisit] = await Promise.all([
                NotesAPI.byTriage((t as any).triage.id),
                OrdersAPI.listByVisit(vid),
            ]);

            setNotes(Array.isArray(allNotes) ? allNotes : []);
            setVisitOrders(Array.isArray(ordersForVisit) ? ordersForVisit : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to load notes/orders");
            setNotes([]);
            setVisitOrders([]);
        } finally {
            setLoadingWorkspace(false);
        }
    };

    useEffect(() => {
        if (!canView) return;
        loadTickets();
        loadCatalog();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    useEffect(() => {
        if (!activeTicket) {
            setNotes([]);
            setVisitOrders([]);
            return;
        }
        loadWorkspace(activeTicket);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTicket?.id]);

    /* ---------- ORDER MODAL HELPERS ---------- */

    const categories = useMemo(() => {
        const set = new Set<string>();
        for (const c of catalog || []) {
            if (c?.active && c?.category) set.add(String(c.category));
        }
        return Array.from(set).sort();
    }, [catalog]);

    const allowedCatalog = useMemo(() => {
        const base = (catalog || []).filter((c) => c?.active);

        if (orderType === "lab") {
            return base.filter((c) => String(c.category) === "lab_test");
        }

        return base.filter((c) => String(c.category) === "pharmacy_drug" || String(c.category) === "pharmacy_supply");
    }, [catalog, orderType]);

    const filteredCatalog = useMemo(() => {
        const base = allowedCatalog;
        if (!category) return base;
        return base.filter((c) => String(c.category) === String(category));
    }, [allowedCatalog, category]);

    const itemPrice = (catalogId: string) => {
        const c = (catalog || []).find((x) => x.id === catalogId);
        const n = Number(c?.unit_price);
        return Number.isFinite(n) ? n : 0;
    };

    const addItem = (catalogId: string) => {
        if (!catalogId) return;
        setItems((prev) => {
            if (prev.some((i) => i.id === catalogId)) return prev;
            return [...prev, { id: catalogId, units: 1 }];
        });
    };

    const removeItem = (catalogId: string) => setItems((p) => p.filter((x) => x.id !== catalogId));

    const updateUnits = (catalogId: string, units: number) =>
        setItems((p) => p.map((x) => (x.id === catalogId ? { ...x, units: Math.max(1, units || 1) } : x)));

    useEffect(() => {
        setItems([]);
        setCategory("");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderType]);

    const orderTotal = useMemo(() => items.reduce((sum, it) => sum + Math.max(1, it.units) * itemPrice(it.id), 0), [items, catalog]);

    /* ---------- actions ---------- */

    const saveNote = async () => {
        if (!activeTicket || !myId) return;
        if (!canCreateNote) return;

        if (admitRequested && !admitReason.trim()) {
            setErr("Reason for admission is required.");
            return;
        }

        setSavingNote(true);
        setErr(null);

        try {
            await NotesAPI.create({
                triage: (activeTicket as any).triage.id,
                doctor: myId,
                complaint: complaint.trim(),
                assessment: assessment.trim(),
                diagnosis: diagnosis.trim(),
                plan: plan.trim(),
                admit_requested: admitRequested,
                admit_reason: admitRequested ? admitReason.trim() : undefined,
            } as any);

            setComplaint("");
            setAssessment("");
            setDiagnosis("");
            setPlan("");
            setAdmitRequested(false);
            setAdmitReason("");

            await loadWorkspace(activeTicket);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to save note");
        } finally {
            setSavingNote(false);
        }
    };

    const createOrder = async () => {
        if (!activeTicket || !myId) return;
        if (!canCreateOrder) return;

        if (items.length === 0) return setErr("Add at least one item.");

        for (const it of items) {
            if (!it.id) return setErr("Invalid item selected.");
            if (!Number.isFinite(num(it.units)) || num(it.units) <= 0) return setErr("Units must be at least 1.");

            const inAllowed = allowedCatalog.some((c) => String(c.id) === String(it.id));
            if (!inAllowed) return setErr("One of the selected items is not allowed for this order type.");

            const price = itemPrice(it.id);
            if (!Number.isFinite(price) || price <= 0) return setErr("One of the selected items has an invalid unit price in catalog.");
        }

        setSavingOrder(true);
        setErr(null);

        try {
            const created = await OrdersAPI.create({
                visit: (activeTicket as any).triage.visit.id,
                created_by: myId,
                order_type: orderType,
                status: "Submitted" as any,
                notes: orderNotes.trim() || undefined,
                items: items.map((i) => ({
                    id: i.id,
                    units: Math.max(1, Number(i.units) || 1),
                    selling_price: itemPrice(i.id),
                })),
                insurance: insured
                    ? {
                        required: true,
                        provider: insProvider,
                        category: insCategory,
                    }
                    : {
                        required: false,
                    },

            } as any);

            if (orderType === "lab") {
                const labItems: LabOrderInput[] = items.map((i) => {
                    const c = (catalog || []).find((x) => String(x.id) === String(i.id));
                    return {
                        test_item_id: i.id,
                        test_code: c?.code,
                        test_name: c?.name,
                        priority: labPriority,
                        notes: orderNotes.trim() || "",
                    };
                });

                await OrdersAPI.addLabOrders(created.id, labItems);
            }

            setItems([]);
            setOrderNotes("");
            setCategory("");
            setOrderOpen(false);

            await loadWorkspace(activeTicket);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to create order");
        } finally {
            setSavingOrder(false);
        }
    };

    /* ---------- guards ---------- */

    if (!canView) {
        return (
            <Card>
                <div className="text-sm text-gray-600">You don’t have access to doctor notes.</div>
            </Card>
        );
    }

    /* ---------- render ---------- */

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Doctor Notes</div>
                    <div className="text-xs text-gray-500">Your assigned patients & clinical workspace.</div>
                </div>
                <Button variant="ghost" onClick={loadTickets} disabled={loadingTickets}>
                    {loadingTickets ? "Refreshing..." : "Refresh"}
                </Button>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {/* LEFT */}
                <Card className="md:col-span-1 p-0">
                    {/* ✅ Date filter + count */}
                    <div className="px-4 py-3 border-b">
                        <div className="flex items-center justify-between gap-2">
                            <div className="text-sm font-semibold">My Patients</div>
                            <div className="text-xs text-gray-500">Seen: {myTickets.length}</div>
                        </div>

                        <div className="mt-2 grid grid-cols-2 gap-2">
                            <select
                                className="w-full h-9 rounded-xl border px-2 bg-white text-sm"
                                value={dayFilter}
                                onChange={(e) => setDayFilter(e.target.value as DayFilter)}
                            >
                                <option value="today">Today</option>
                                <option value="yesterday">Yesterday</option>
                                <option value="this_week">This Week</option>
                                <option value="custom">Custom</option>
                                <option value="all">All</option>
                            </select>

                            <Button
                                variant="ghost"
                                onClick={() => {
                                    setDayFilter("today");
                                    const k = toDateKeyLocal(new Date());
                                    setCustomFrom(k);
                                    setCustomTo(k);
                                }}
                            >
                                Today
                            </Button>
                        </div>

                        {dayFilter === "custom" && (
                            <div className="mt-2 grid grid-cols-2 gap-2">
                                <div>
                                    <div className="text-[11px] text-gray-500 mb-1">From</div>
                                    <input
                                        type="date"
                                        className="w-full h-9 rounded-xl border px-2 text-sm"
                                        value={customFrom}
                                        onChange={(e) => setCustomFrom(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <div className="text-[11px] text-gray-500 mb-1">To</div>
                                    <input
                                        type="date"
                                        className="w-full h-9 rounded-xl border px-2 text-sm"
                                        value={customTo}
                                        onChange={(e) => setCustomTo(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="mt-2 text-[11px] text-gray-400">Counting by picked_at (doctor saw patient).</div>
                    </div>

                    {loadingTickets && <div className="p-4 text-sm text-gray-500">Loading…</div>}

                    {!loadingTickets && myTickets.length === 0 && (
                        <div className="p-4 text-sm text-gray-500">No patients found for this date filter.</div>
                    )}

                    {myTickets.map((t: any) => {
                        const seen = ticketSeenAt(t);
                        return (
                            <button
                                key={t.id}
                                onClick={() => setActiveId(t.id)}
                                className={`w-full text-left px-4 py-3 border-b transition ${
                                    (activeTicket as any)?.id === t.id ? "bg-green-50" : "hover:bg-gray-50"
                                }`}
                            >
                                <div className="font-medium text-sm">
                                    {t.triage.visit.patient.first} {t.triage.visit.patient.last}
                                </div>
                                <div className="text-xs text-gray-500">
                                    #{t.ticket_no} • {t.priority}
                                    {seen ? ` • ${seen.toLocaleString()}` : ""}
                                </div>
                            </button>
                        );
                    })}
                </Card>

                {/* RIGHT */}
                <div className="md:col-span-3 space-y-6">
                    {!activeTicket ? (
                        <Card>
                            <div className="text-sm text-gray-500">Select a patient to begin.</div>
                        </Card>
                    ) : (
                        <>
                            {/* Patient summary */}
                            <Card>
                                <div className="text-sm font-semibold mb-2">Patient Summary</div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                    <div>
                                        <b>Name:</b> {patient?.first} {patient?.last}
                                    </div>
                                    <div>
                                        <b>Patient No:</b> {(patient as any)?.patient_no || "-"}
                                    </div>
                                    <div>
                                        <b>Sex:</b> {(patient as any)?.sex || "-"}
                                    </div>
                                    <div>
                                        <b>DOB:</b>{" "}
                                        {(patient as any)?.date_of_birth ? new Date((patient as any).date_of_birth).toLocaleDateString() : "-"}
                                    </div>

                                    {(patient as any)?.insurance ? (
                                        <div className="md:col-span-2">
                                            <b>Insurance:</b> {String((patient as any).insurance.provider || "SHA").toUpperCase()} •{" "}
                                            {String((patient as any).insurance.status || "pending").toUpperCase()} •{" "}
                                            {String((patient as any).insurance.category || "-")}
                                            {(patient as any).insurance.number ? ` • ${(patient as any).insurance.number}` : ""}
                                        </div>
                                    ) : (
                                        <div className="md:col-span-2">
                                            <b>Insurance:</b> CASH / MPESA
                                        </div>
                                    )}
                                </div>
                            </Card>

                            {/* TRIAGE */}
                            <Card>
                                <div className="text-sm font-semibold mb-2">Triage Information</div>

                                {!triage ? (
                                    <div className="text-sm text-gray-500">No triage data found for this ticket.</div>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                                            <div>
                                                <b>Temp:</b> {triage.temperature || "-"}
                                            </div>
                                            <div>
                                                <b>BP:</b> {triage.bp_systolic ?? "-"} / {triage.bp_diastolic ?? "-"}
                                            </div>
                                            <div>
                                                <b>Pulse:</b> {triage.pulse ?? "-"}
                                            </div>
                                            <div>
                                                <b>SpO₂:</b> {triage.spo2 || "-"}
                                            </div>
                                            <div>
                                                <b>Resp:</b> {triage.resp_rate ?? "-"}
                                            </div>
                                            <div>
                                                <b>Weight:</b> {triage.weight_kg || "-"} kg
                                            </div>
                                            <div>
                                                <b>Height:</b> {triage.height_cm || "-"} cm
                                            </div>
                                        </div>

                                        <div className="mt-2 text-sm">
                                            <b>Chief Complaint:</b> {triage.chief_complaint || "-"}
                                        </div>

                                        {triage.notes && (
                                            <div className="mt-1 text-sm text-gray-600">
                                                <b>Triage Notes:</b> {triage.notes}
                                            </div>
                                        )}
                                    </>
                                )}
                            </Card>

                            {/* Notes history */}
                            <Card>
                                <div className="text-sm font-semibold mb-3">Clinical Notes</div>

                                {loadingWorkspace && <div className="text-sm text-gray-500">Loading notes…</div>}
                                {!loadingWorkspace && notes.length === 0 && <div className="text-sm text-gray-500 mb-2">No notes yet.</div>}

                                {notes.map((n: any) => (
                                    <div key={n.id} className="border rounded-xl p-3 mb-3 bg-gray-50">
                                        <div className="flex items-center justify-between mb-1">
                                            <div className="text-xs text-gray-500">
                                                {n.created_at ? new Date(n.created_at).toLocaleString() : "-"} • {who(n.doctor)}
                                            </div>
                                            {n.admit_requested && <AdmitBadge status={n.admit_status} />}
                                        </div>

                                        <div>
                                            <b>Complaint:</b> {n.complaint}
                                        </div>
                                        <div>
                                            <b>Assessment:</b> {n.assessment}
                                        </div>
                                        <div>
                                            <b>Diagnosis:</b> {n.diagnosis}
                                        </div>
                                        <div>
                                            <b>Plan:</b> {n.plan}
                                        </div>

                                        {n.admit_requested && (
                                            <div className="mt-1 text-sm">
                                                <b>Admission reason:</b> {n.admit_reason || "-"}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </Card>

                            {/* Add note */}
                            <Card>
                                <div className="text-sm font-semibold mb-2">Add New Note</div>

                                <div className="space-y-2">
                                    <Textarea placeholder="Complaint" value={complaint} onChange={(e) => setComplaint(e.target.value)} />
                                    <Textarea placeholder="Assessment" value={assessment} onChange={(e) => setAssessment(e.target.value)} />
                                    <Textarea placeholder="Diagnosis" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
                                    <Textarea placeholder="Plan" value={plan} onChange={(e) => setPlan(e.target.value)} />
                                </div>

                                <div className="mt-3 border-t pt-3">
                                    <div className="flex items-center gap-2">
                                        <input type="checkbox" checked={admitRequested} onChange={(e) => setAdmitRequested(e.target.checked)} />
                                        <span className="text-sm font-medium">Request Admission</span>
                                    </div>

                                    {admitRequested && (
                                        <Textarea
                                            className="mt-2"
                                            placeholder="Reason for admission (required)"
                                            value={admitReason}
                                            onChange={(e) => setAdmitReason(e.target.value)}
                                        />
                                    )}
                                </div>

                                <Button className="mt-3" onClick={saveNote} disabled={!canCreateNote || savingNote}>
                                    {savingNote ? "Saving…" : "Save Note"}
                                </Button>
                            </Card>

                            {/* Lab Results */}
                            <Card>
                                <div className="flex items-center justify-between mb-2">
                                    <div className="text-sm font-semibold">Lab Results</div>
                                    <div className="text-xs text-gray-500">Completed: {completedLabRows.length}</div>
                                </div>

                                {completedLabRows.length === 0 ? (
                                    <div className="text-sm text-gray-500">No completed lab results yet.</div>
                                ) : (
                                    <div className="space-y-2">
                                        {completedLabRows.map(({ order, lab }) => (
                                            <div key={lab.id} className="border rounded-xl p-3">
                                                <div className="flex items-center justify-between gap-3">
                                                    <div>
                                                        <div className="text-sm font-medium">{lab.test_name || "-"}</div>
                                                        <div className="text-xs text-gray-500">
                                                            Code: {lab.test_code || "-"} • Completed:{" "}
                                                            {lab.completed_at ? new Date(lab.completed_at).toLocaleString() : "-"}
                                                        </div>
                                                        <div className="text-[11px] text-gray-400 mt-1">
                                                            Order: {String(order?.id || "").slice(0, 8) || "-"}
                                                        </div>
                                                    </div>

                                                    <Button variant="ghost" onClick={() => openViewResult(lab)}>
                                                        View Result
                                                    </Button>
                                                </div>

                                                {lab?.result?.interpretation && (
                                                    <div className="text-xs text-gray-700 mt-2">
                                                        <b>Interpretation:</b> {String(lab.result.interpretation)}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </Card>

                            {/* Orders */}
                            <Card>
                                <div className="flex items-center justify-between mb-2">
                                    <div className="text-sm font-semibold">Orders for this Visit</div>
                                    <Button onClick={() => setOrderOpen(true)} disabled={!canCreateOrder}>
                                        Create Pharmacy / Lab Order
                                    </Button>
                                </div>

                                <div className="text-xs text-gray-500 mb-2">Visit ID: {visitId || "-"}</div>

                                {visitOrders.length === 0 && <div className="text-sm text-gray-500">No orders found for this visit.</div>}

                                {visitOrders.map((o: any) => (
                                    <div key={o.id} className="border rounded-xl p-3 mb-2">
                                        <div className="flex items-center justify-between">
                                            <div className="text-xs text-gray-500">
                                                {String(o.order_type || "").toUpperCase()} • {o.status}
                                                {o.created_by ? ` • by ${who(o.created_by)}` : ""}
                                            </div>
                                            <div className="text-xs text-gray-600">Total: KES {calcTotal(o)}</div>
                                        </div>

                                        <ul className="list-disc ml-5 text-sm mt-2">
                                            {(o.items || []).map((i: any) => (
                                                <li key={i.id}>
                                                    {i.name} × {i.units} (KES {Number(i.selling_price ?? i.unit_price ?? 0)})
                                                </li>
                                            ))}
                                        </ul>

                                        {normOrderType(o.order_type) === "lab" && Array.isArray(o.lab_orders) && (
                                            <div className="mt-2 text-xs text-gray-600">Lab queue items: {o.lab_orders.length}</div>
                                        )}

                                        {o.insurance?.required && (
                                            <div className="mt-2 text-xs text-gray-600">
                                                Insurance: {String(o.insurance.status || "").toUpperCase()}
                                                {" • "}
                                                Approved: KES {Number(o.insurance?.amounts?.approved ?? 0)}
                                                {" • "}
                                                Patient: KES {Number(o.insurance?.amounts?.patient_balance ?? 0)}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </Card>
                        </>
                    )}
                </div>

                {/* ORDER MODAL */}
                <Modal open={orderOpen} title="Create Order" onClose={() => setOrderOpen(false)}>
                    <div className="space-y-4">
                        <div>
                            <div className="text-xs text-gray-600 mb-1">Order type</div>
                            <select
                                className="w-full h-10 rounded-xl border px-3 bg-white"
                                value={orderType}
                                onChange={(e) => setOrderType(e.target.value as any)}
                            >
                                <option value="pharmacy">Pharmacy</option>
                                <option value="lab">Lab</option>
                            </select>
                            <div className="text-[11px] text-gray-400 mt-1">Pharmacy orders appear in the Pharmacy Queue. Lab orders appear in the Lab Queue.</div>
                        </div>

                        {orderType === "lab" && (
                            <div>
                                <div className="text-xs text-gray-600 mb-1">Lab priority</div>
                                <select
                                    className="w-full h-10 rounded-xl border px-3 bg-white"
                                    value={labPriority}
                                    onChange={(e) => setLabPriority(e.target.value as any)}
                                >
                                    <option value="routine">routine</option>
                                    <option value="urgent">urgent</option>
                                </select>
                            </div>
                        )}

                        <div className="rounded-xl border px-3 py-2">
                            <div className="flex items-center gap-2">
                                <input type="checkbox" checked={insured} onChange={(e) => setInsured(e.target.checked)} />
                                <div className="text-sm font-medium">Insured patient</div>
                            </div>

                            {insured && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                                    <div>
                                        <div className="text-xs text-gray-600 mb-1">Provider</div>
                                        <input className="w-full h-10 rounded-xl border px-3" value={insProvider} onChange={(e) => setInsProvider(e.target.value)} />
                                    </div>

                                    <div>
                                        <div className="text-xs text-gray-600 mb-1">Category</div>
                                        <select
                                            className="w-full h-10 rounded-xl border px-3 bg-white"
                                            value={insCategory}
                                            onChange={(e) => setInsCategory(e.target.value)}
                                        >
                                            <option value="outpatient">outpatient</option>
                                            <option value="inpatient">inpatient</option>
                                        </select>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div>
                            <div className="text-xs text-gray-600 mb-1">Catalog category</div>
                            <select className="w-full h-10 rounded-xl border px-3 bg-white" value={category} onChange={(e) => setCategory(e.target.value)}>
                                <option value="">All allowed</option>
                                {categories
                                    .filter((c) => {
                                        if (orderType === "lab") return c === "lab_test";
                                        return c === "pharmacy_drug" || c === "pharmacy_supply";
                                    })
                                    .map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                            </select>
                        </div>

                        <div>
                            <div className="text-xs text-gray-600 mb-1">Add item</div>
                            <select className="w-full h-10 rounded-xl border px-3 bg-white" value="" onChange={(e) => addItem(e.target.value)}>
                                <option value="">Select catalog item…</option>
                                {filteredCatalog.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.code} — {c.name} (KES {c.unit_price}) • {c.category}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <div className="text-xs text-gray-600 mb-2">{orderType === "lab" ? "Selected tests" : "Prescribed items"}</div>

                            {items.length === 0 ? (
                                <div className="text-sm text-gray-500">No items added yet.</div>
                            ) : (
                                <div className="space-y-2">
                                    {items.map((it) => {
                                        const c = (catalog || []).find((x) => x.id === it.id);
                                        const unitPrice = itemPrice(it.id);

                                        return (
                                            <div key={it.id} className="flex items-center gap-2 border rounded-xl px-3 py-2">
                                                <div className="flex-1">
                                                    <div className="text-sm font-medium">{c?.name || it.id}</div>
                                                    <div className="text-xs text-gray-500">
                                                        {c?.code || ""} {c?.category ? `• ${c.category}` : ""} • Unit: KES {unitPrice}
                                                    </div>
                                                </div>

                                                <div className="w-28">
                                                    <div className="text-[11px] text-gray-600 mb-1">Units</div>
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        className="w-full h-9 border rounded-xl px-2 text-sm"
                                                        value={it.units}
                                                        onChange={(e) => updateUnits(it.id, Number(e.target.value))}
                                                    />
                                                </div>

                                                <button type="button" className="text-sm text-red-600 px-2" onClick={() => removeItem(it.id)}>
                                                    Remove
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="text-sm text-gray-800">
                            <b>Order total:</b> KES {orderTotal}
                        </div>

                        <div>
                            <div className="text-xs text-gray-600 mb-1">Order notes (optional)</div>
                            <Textarea
                                placeholder={orderType === "lab" ? "e.g. fasting, suspected malaria..." : "e.g. Take after meals..."}
                                value={orderNotes}
                                onChange={(e) => setOrderNotes(e.target.value)}
                            />
                        </div>

                        <Button onClick={createOrder} disabled={savingOrder || items.length === 0}>
                            {savingOrder ? "Creating…" : orderType === "lab" ? "Create Lab Order" : "Create Pharmacy Order"}
                        </Button>
                    </div>
                </Modal>

                {/* View Result modal */}
                <Modal open={viewResultOpen} onClose={() => setViewResultOpen(false)} title="Lab Result">
                    {!viewLab ? null : (
                        <div className="space-y-3">
                            <div className="text-sm font-semibold">{viewLab.test_name || "-"}</div>
                            <div className="text-xs text-gray-500">
                                Completed: {viewLab.completed_at ? new Date(viewLab.completed_at).toLocaleString() : "-"}
                            </div>

                            <div>
                                <div className="text-xs text-gray-600 mb-1">Result</div>
                                <pre className="text-xs bg-gray-50 border rounded-xl p-3 overflow-auto">
                  {JSON.stringify(viewLab.result || {}, null, 2)}
                </pre>
                            </div>

                            {viewLab?.result?.interpretation && (
                                <div className="text-sm">
                                    <b>Interpretation:</b> {String(viewLab.result.interpretation)}
                                </div>
                            )}

                            {Array.isArray(viewLab.attachments) && viewLab.attachments.length > 0 && (
                                <div>
                                    <div className="text-xs text-gray-600 mb-1">Attachments</div>
                                    <div className="space-y-1">
                                        {viewLab.attachments.map((a: any) => (
                                            <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="text-sm underline">
                                                📄 {a.name}
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex justify-end">
                                <Button variant="ghost" onClick={() => setViewResultOpen(false)}>
                                    Close
                                </Button>
                            </div>
                        </div>
                    )}
                </Modal>
            </div>
        </div>
    );
}
