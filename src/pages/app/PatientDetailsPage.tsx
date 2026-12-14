// pages/app/PatientDetailsPage.tsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";

import { PatientsAPI, type Patient } from "../../services/patients.api";
import { VisitsAPI, type Visit } from "../../services/visits.api";
import { useAuth } from "../../contexts/AuthContext";

/* ---------------- helpers ---------------- */

const genVisitNumber = () => String(Math.floor(100000 + Math.random() * 900000));

const calcAge = (dob?: string) => {
    if (!dob) return "—";
    const d = new Date(dob);
    if (Number.isNaN(d.getTime())) return "—";
    const t = new Date();
    let a = t.getFullYear() - d.getFullYear();
    if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--;
    return String(a);
};

const norm = (s: any) => String(s || "").trim().toLowerCase();

const StatusBadge = ({ status }: { status: any }) => {
    const s = norm(status);

    // tweak these mappings to match your real visit statuses
    const tone =
        s.includes("pending") || s.includes("draft")
            ? "bg-yellow-100 text-yellow-800 border-yellow-200"
            : s.includes("paid") || s.includes("complete") || s.includes("completed")
                ? "bg-green-100 text-green-800 border-green-200"
                : s.includes("cancel") || s.includes("reject") || s.includes("failed")
                    ? "bg-red-100 text-red-800 border-red-200"
                    : s.includes("in") || s.includes("processing") || s.includes("billing")
                        ? "bg-blue-100 text-blue-800 border-blue-200"
                        : "bg-gray-100 text-gray-700 border-gray-200";

    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium ${tone}`}>
      {String(status || "—")}
    </span>
    );
};

function Pagination({
                        page,
                        pageSize,
                        total,
                        onPage,
                        onPageSize,
                    }: {
    page: number;
    pageSize: number;
    total: number;
    onPage: (p: number) => void;
    onPageSize: (n: number) => void;
}) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const canPrev = page > 1;
    const canNext = page < totalPages;

    // nice small window: [page-2 .. page+2]
    const pages = useMemo(() => {
        const start = Math.max(1, page - 2);
        const end = Math.min(totalPages, page + 2);
        const arr: number[] = [];
        for (let i = start; i <= end; i++) arr.push(i);
        return arr;
    }, [page, totalPages]);

    return (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mt-4">
            <div className="text-xs text-gray-500">
                Showing{" "}
                <b>
                    {total === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}
                </b>{" "}
                of <b>{total}</b>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Rows:</span>
                    <select
                        className="h-9 rounded-xl border border-gray-200 px-2 text-sm bg-white"
                        value={pageSize}
                        onChange={(e) => onPageSize(Number(e.target.value))}
                    >
                        {[5, 10, 20, 50].map((n) => (
                            <option key={n} value={n}>
                                {n}
                            </option>
                        ))}
                    </select>
                </div>

                <Button variant="ghost" disabled={!canPrev} onClick={() => onPage(1)}>
                    First
                </Button>
                <Button variant="ghost" disabled={!canPrev} onClick={() => onPage(page - 1)}>
                    Prev
                </Button>

                {pages[0] > 1 && <span className="text-xs text-gray-400 px-1">…</span>}

                {pages.map((p) => (
                    <button
                        key={p}
                        onClick={() => onPage(p)}
                        className={`h-9 min-w-[36px] px-3 rounded-xl border text-sm ${
                            p === page ? "bg-gray-900 text-white border-gray-900" : "bg-white border-gray-200 text-gray-800"
                        }`}
                    >
                        {p}
                    </button>
                ))}

                {pages[pages.length - 1] < totalPages && <span className="text-xs text-gray-400 px-1">…</span>}

                <Button variant="ghost" disabled={!canNext} onClick={() => onPage(page + 1)}>
                    Next
                </Button>
                <Button variant="ghost" disabled={!canNext} onClick={() => onPage(totalPages)}>
                    Last
                </Button>
            </div>
        </div>
    );
}

/* ---------------- page ---------------- */

export default function PatientDetailsPage() {
    const { id } = useParams<{ id: string }>();
    const nav = useNavigate();
    const { auth } = useAuth();

    const [patient, setPatient] = useState<Patient | null>(null);
    const [visits, setVisits] = useState<Visit[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    // ✅ search + filters
    const [q, setQ] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");

    // ✅ pagination
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const canCreateVisit = !!auth?.user?.permissions?.["visits.create"];

    const load = async () => {
        if (!id) return;
        setErr(null);
        setLoading(true);
        try {
            const p = await PatientsAPI.getById(id);
            const v = await VisitsAPI.listByPatient(id);

            setPatient(p);
            setVisits(Array.isArray(v) ? v : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load patient");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    const startVisit = async () => {
        if (!id || !auth?.user?.id) return;
        setBusy(true);
        try {
            const v = await VisitsAPI.create({
                patient: id,
                created_by: auth.user.id,
                visit_number: genVisitNumber(),
                status: "PENDING_REG_FEE",
            });

            nav(`/app/billing/registration?visit=${v.id}`);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to start visit");
        } finally {
            setBusy(false);
        }
    };

    // ✅ status options
    const statusOptions = useMemo(() => {
        const s = new Set<string>();
        visits.forEach((v: any) => {
            const st = String(v?.status || "").trim();
            if (st) s.add(st);
        });
        return Array.from(s).sort((a, b) => a.localeCompare(b));
    }, [visits]);

    // ✅ filtered visits
    const filtered = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return (visits || [])
            .filter((v: any) => {
                if (statusFilter === "all") return true;
                return String(v?.status || "").toLowerCase() === String(statusFilter).toLowerCase();
            })
            .filter((v: any) => {
                if (!needle) return true;
                const vn = String(v?.visit_number || "").toLowerCase();
                const st = String(v?.status || "").toLowerCase();
                const date = v?.created_at ? new Date(v.created_at).toLocaleString().toLowerCase() : "";
                return vn.includes(needle) || st.includes(needle) || date.includes(needle);
            })
            .sort((a: any, b: any) => new Date(b?.created_at || 0).getTime() - new Date(a?.created_at || 0).getTime());
    }, [visits, q, statusFilter]);

    // reset page when filters change
    useEffect(() => {
        setPage(1);
    }, [q, statusFilter, pageSize]);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);

    const pageRows = useMemo(() => {
        const start = (safePage - 1) * pageSize;
        const end = start + pageSize;
        return filtered.slice(start, end);
    }, [filtered, safePage, pageSize]);

    if (loading) return <Card>Loading…</Card>;
    if (!patient) return <Card className="text-sm text-gray-600">Patient not found.</Card>;

    return (
        <div className="space-y-6">
            {/* Patient Bio */}
            <Card>
                <div className="flex items-center justify-between">
                    <div>
                        <div className="text-xl font-semibold">
                            {patient.first} {patient.last}
                        </div>
                        <div className="text-xs text-gray-500">
                            {patient.sex} · Age {calcAge(patient.date_of_birth)}
                        </div>
                        <div className="text-xs text-gray-500">
                            Phone: {patient.phone || "—"} · ID: {patient.national_id || "—"}
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => nav(`/app/patients/edit/${patient.id}`)}>
                            Edit
                        </Button>
                        <Button onClick={startVisit} disabled={!canCreateVisit || busy}>
                            {busy ? "Starting..." : "New Visit"}
                        </Button>
                    </div>
                </div>
            </Card>

            {/* Visits */}
            <Card>
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold">Visits</h2>
                        <div className="text-xs text-gray-500">Search, filter by status, and paginate.</div>
                    </div>

                    <div className="flex flex-col md:flex-row gap-2 w-full md:w-auto">
                        <div className="w-full md:w-[280px]">
                            <div className="text-xs text-gray-600 mb-1">Search</div>
                            <Input placeholder="Visit no, status, date..." value={q} onChange={(e) => setQ(e.target.value)} />
                        </div>

                        <div className="w-full md:w-[220px]">
                            <div className="text-xs text-gray-600 mb-1">Status</div>
                            <select
                                className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm bg-white"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                            >
                                <option value="all">All</option>
                                {statusOptions.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Visit No</th>
                            <th className="p-2">Date</th>
                            <th className="p-2">Status</th>
                            <th className="p-2">Actions</th>
                        </tr>
                        </thead>

                        <tbody>
                        {pageRows.length === 0 && (
                            <tr>
                                <td colSpan={4} className="p-4 text-center text-gray-500">
                                    No visits found.
                                </td>
                            </tr>
                        )}

                        {pageRows.map((v: any) => (
                            <tr key={v.id} className="border-t">
                                <td className="p-2 font-medium">{v.visit_number}</td>
                                <td className="p-2">{v.created_at ? new Date(v.created_at).toLocaleString() : "—"}</td>
                                <td className="p-2">
                                    <StatusBadge status={v.status} />
                                </td>
                                <td className="p-2">
                                    {String(v.status || "") === "PENDING_REG_FEE" ? (
                                        <Button size="sm" onClick={() => nav(`/app/billing/registration?visit=${v.id}`)}>
                                            Continue Billing
                                        </Button>
                                    ) : (
                                        <Button size="sm" variant="secondary" onClick={() => nav(`/app/visits/${v.id}`)}>
                                            Open Visit
                                        </Button>
                                    )}
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>

                <Pagination
                    page={safePage}
                    pageSize={pageSize}
                    total={total}
                    onPage={(p) => setPage(p)}
                    onPageSize={(n) => setPageSize(n)}
                />
            </Card>

            {err && <div className="text-sm text-wa-red">{err}</div>}
        </div>
    );
}
