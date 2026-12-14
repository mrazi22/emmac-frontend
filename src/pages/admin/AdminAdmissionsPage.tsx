import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { AdmissionsAPI, type Admission } from "../../services/admissions.api";

const when = (iso?: string | null) => {
    if (!iso) return "-";
    try {
        return new Date(iso).toLocaleString();
    } catch {
        return iso;
    }
};

export default function AdminAdmissionsPage() {
    const [rows, setRows] = useState<Admission[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [filter, setFilter] = useState<"ALL" | "Admitted" | "Discharged">("Admitted");

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const data = await AdmissionsAPI.list();
            setRows(data);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load admissions");
            setRows([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const filtered = useMemo(() => {
        if (filter === "ALL") return rows;
        return rows.filter((a) => String(a.status) === filter);
    }, [rows, filter]);

    const admittedCount = useMemo(
        () => rows.filter((a) => String(a.status) === "Admitted").length,
        [rows]
    );

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Admissions</div>
                    <div className="text-xs text-gray-500">
                        View all admitted patients and bed occupancy.
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <select
                        className="border rounded-xl px-3 py-2 text-sm bg-white"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value as any)}
                    >
                        <option value="Admitted">Admitted</option>
                        <option value="Discharged">Discharged</option>
                        <option value="ALL">All</option>
                    </select>

                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh"}
                    </Button>
                </div>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            <Card>
                <div className="flex items-center justify-between">
                    <div className="text-lg font-semibold">Admissions list</div>
                    <div className="text-xs text-gray-500">
                        Currently admitted:{" "}
                        <span className="font-semibold text-gray-700">{admittedCount}</span>
                    </div>
                </div>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Patient</th>
                            <th className="p-2">Phone</th>
                            <th className="p-2">Visit #</th>
                            <th className="p-2">Ward</th>
                            <th className="p-2">Bed</th>
                            <th className="p-2">Status</th>
                            <th className="p-2">Admitted at</th>
                            <th className="p-2">Discharged at</th>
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

                        {!loading && filtered.length === 0 && (
                            <tr>
                                <td colSpan={8} className="p-4 text-center text-gray-500">
                                    No admissions found.
                                </td>
                            </tr>
                        )}

                        {!loading &&
                            filtered.map((a) => (
                                <tr key={a.id} className="border-t">
                                    <td className="p-2 font-medium">
                                        {a.visit?.patient?.first} {a.visit?.patient?.last}
                                        <div className="text-[11px] text-gray-500">
                                            {a.visit?.patient?.patient_no ? `#${a.visit.patient.patient_no}` : ""}
                                        </div>
                                    </td>
                                    <td className="p-2">{a.visit?.patient?.phone || "-"}</td>
                                    <td className="p-2">{a.visit?.visit_number || "-"}</td>
                                    <td className="p-2">{a.ward?.name || "-"}</td>
                                    <td className="p-2">{a.bed?.number || "-"}</td>
                                    <td className="p-2">
                      <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs">
                        {a.status}
                      </span>
                                    </td>
                                    <td className="p-2 text-xs text-gray-500">{when(a.admitted_at)}</td>
                                    <td className="p-2 text-xs text-gray-500">{when(a.discharged_at)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
