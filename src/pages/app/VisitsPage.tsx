import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { VisitsAPI, type Visit, type VisitStatus, STATUSES } from "../../services/visits.api";
import { useAuth } from "../../contexts/AuthContext";

type FilterStatus = VisitStatus | "ALL";

const calcAge = (dobISO?: string) => {
    if (!dobISO) return "";
    const dob = new Date(dobISO);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    return age;
};

const isVisitStatus = (v: string): v is VisitStatus => {
    return (STATUSES as readonly string[]).includes(v);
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

export default function VisitsPage() {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};
    const canView = !!perms["visits.view"];
    const canUpdate = !!perms["visits.update"];

    const [visits, setVisits] = useState<Visit[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [filter, setFilter] = useState<FilterStatus>("ALL");

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const data = await VisitsAPI.list();
            setVisits(data);
        } catch (e: unknown) {
            setErr(getErrMsg(e, "Failed to load visits"));
            setVisits([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (canView) load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    const rows = useMemo(() => {
        if (filter === "ALL") return visits;
        return visits.filter((v) => v.status === filter);
    }, [visits, filter]);

    const setStatus = async (v: Visit, status: VisitStatus) => {
        setErr(null);
        try {
            await VisitsAPI.update(v.id, { status });
            await load();
        } catch (e: unknown) {
            setErr(getErrMsg(e, "Failed to update visit"));
        }
    };

    if (!canView) {
        return (
            <Card>
                <div className="text-sm text-gray-600">You don’t have access to view visits.</div>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Visits</div>
                    <div className="text-xs text-gray-500">Track patient visits through workflow.</div>
                </div>

                <div className="flex items-center gap-2">
                    <select
                        className="border rounded-xl px-3 py-2 text-sm bg-white"
                        value={filter}
                        onChange={(e) => {
                            const v = e.target.value;
                            if (v === "ALL" || isVisitStatus(v)) setFilter(v);
                        }}
                    >
                        <option value="ALL">All</option>
                        {STATUSES.map((s) => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                    </select>

                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh"}
                    </Button>
                </div>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            <Card>
                <h2 className="text-lg font-semibold">All visits</h2>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Visit #</th>
                            <th className="p-2">Patient No</th>
                            <th className="p-2">Patient</th>
                            <th className="p-2">Age</th>
                            <th className="p-2">Status</th>
                            <th className="p-2">Created by</th>
                            <th className="p-2">Action</th>
                        </tr>
                        </thead>

                        <tbody>
                        {loading && (
                            <tr>
                                <td colSpan={7} className="p-4 text-center text-gray-500">
                                    Loading...
                                </td>
                            </tr>
                        )}

                        {!loading && rows.length === 0 && (
                            <tr>
                                <td colSpan={7} className="p-4 text-center text-gray-500">
                                    No visits found.
                                </td>
                            </tr>
                        )}

                        {!loading &&
                            rows.map((v) => (
                                <tr key={v.id} className="border-t">
                                    <td className="p-2 font-medium">{v.visit_number}</td>

                                    <td className="p-2 font-medium text-wa-dark">
                                        {v.patient?.patient_no || "—"}
                                    </td>

                                    <td className="p-2">
                                        {v.patient?.first} {v.patient?.last}
                                    </td>

                                    <td className="p-2">{calcAge(v.patient?.date_of_birth)}</td>

                                    <td className="p-2">
                                            <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs">
                                                {v.status}
                                            </span>
                                    </td>

                                    <td className="p-2 text-gray-600">
                                        {v.created_by?.username ||
                                            v.created_by?.email ||
                                            `${v.created_by?.first || ""} ${v.created_by?.last || ""}`}
                                    </td>

                                    <td className="p-2">
                                        {!canUpdate ? (
                                            <span className="text-xs text-gray-400">No access</span>
                                        ) : (
                                            <div className="flex items-center gap-2">
                                                <select
                                                    className="border rounded-xl px-2 py-1 text-sm bg-white"
                                                    value={v.status}
                                                    onChange={(e) => {
                                                        const next = e.target.value;
                                                        if (isVisitStatus(next)) setStatus(v, next);
                                                    }}
                                                >
                                                    {STATUSES.map((s) => (
                                                        <option key={s} value={s}>
                                                            {s}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
