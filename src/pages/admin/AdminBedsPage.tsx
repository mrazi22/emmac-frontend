import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { BedsAPI, type Bed, type BedStatus } from "../../services/beds.api";
import { WardsAPI, type Ward } from "../../services/wards.api";

const BED_STATUSES: BedStatus[] = ["Available", "Occupied", "Maintenance"];

export default function AdminBedsPage() {
    const [wards, setWards] = useState<Ward[]>([]);
    const [beds, setBeds] = useState<Bed[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [wardId, setWardId] = useState("");
    const [number, setNumber] = useState("");
    const [status, setStatus] = useState<BedStatus>("Available");

    const [filterWard, setFilterWard] = useState<string>("ALL");
    const [filterStatus, setFilterStatus] = useState<BedStatus | "ALL">("ALL");

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const [w, b] = await Promise.all([WardsAPI.list(), BedsAPI.list()]);
            setWards(w);
            setBeds(b);

            // default selection for create form
            if (!wardId && w.length > 0) setWardId(w[0].id);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load beds/wards");
            setWards([]);
            setBeds([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const create = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);

        if (!wardId) return setErr("Select a ward.");
        if (!number.trim()) return setErr("Bed number is required (e.g. BD-23).");

        setSaving(true);
        try {
            await BedsAPI.create({ ward: wardId, number: number.trim(), status });
            setNumber("");
            setStatus("Available");
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to create bed");
        } finally {
            setSaving(false);
        }
    };

    const updateStatus = async (bed: Bed, next: BedStatus) => {
        setErr(null);
        try {
            await BedsAPI.update(bed.id, { status: next });
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to update bed");
        }
    };

    const rows = useMemo(() => {
        return beds.filter((b) => {
            const okWard = filterWard === "ALL" ? true : b.ward?.id === filterWard;
            const okStatus = filterStatus === "ALL" ? true : b.status === filterStatus;
            return okWard && okStatus;
        });
    }, [beds, filterWard, filterStatus]);

    const occupiedCount = useMemo(
        () => beds.filter((b) => String(b.status).toLowerCase() === "occupied").length,
        [beds]
    );
    const availableCount = useMemo(
        () => beds.filter((b) => String(b.status).toLowerCase() === "available").length,
        [beds]
    );

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Beds</div>
                    <div className="text-xs text-gray-500">
                        Manage bed inventory and occupancy.
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <div className="text-xs text-gray-500">
                        Available: <span className="font-semibold text-gray-700">{availableCount}</span>{" "}
                        • Occupied: <span className="font-semibold text-gray-700">{occupiedCount}</span>
                    </div>
                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh"}
                    </Button>
                </div>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Create bed */}
                <Card>
                    <div className="text-lg font-semibold">Create bed</div>

                    <form onSubmit={create} className="mt-4 space-y-3">
                        <div>
                            <label className="text-xs text-gray-600">Ward</label>
                            <select
                                className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white w-full"
                                value={wardId}
                                onChange={(e) => setWardId(e.target.value)}
                                disabled={wards.length === 0}
                            >
                                {wards.length === 0 ? (
                                    <option value="">No wards found</option>
                                ) : (
                                    wards.map((w) => (
                                        <option key={w.id} value={w.id}>
                                            {w.name} ({w.id.slice(0, 6)}…)
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Bed number</label>
                            <Input
                                placeholder="BD-23"
                                value={number}
                                onChange={(e) => setNumber(e.target.value)}
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-600">Status</label>
                            <select
                                className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white w-full"
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                            >
                                {BED_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <Button type="submit" disabled={saving}>
                            {saving ? "Saving..." : "Create bed"}
                        </Button>
                    </form>
                </Card>

                {/* List beds */}
                <Card>
                    <div className="flex items-center justify-between">
                        <div className="text-lg font-semibold">All beds</div>

                        <div className="flex items-center gap-2">
                            <select
                                className="border rounded-xl px-3 py-2 text-sm bg-white"
                                value={filterWard}
                                onChange={(e) => setFilterWard(e.target.value)}
                            >
                                <option value="ALL">All wards</option>
                                {wards.map((w) => (
                                    <option key={w.id} value={w.id}>
                                        {w.name}
                                    </option>
                                ))}
                            </select>

                            <select
                                className="border rounded-xl px-3 py-2 text-sm bg-white"
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value as any)}
                            >
                                <option value="ALL">All statuses</option>
                                {BED_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="overflow-auto mt-4">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-gray-500">
                            <tr>
                                <th className="p-2">Bed</th>
                                <th className="p-2">Ward</th>
                                <th className="p-2">Status</th>
                                <th className="p-2">Action</th>
                            </tr>
                            </thead>

                            <tbody>
                            {loading && (
                                <tr>
                                    <td colSpan={4} className="p-4 text-center text-gray-500">
                                        Loading...
                                    </td>
                                </tr>
                            )}

                            {!loading && rows.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="p-4 text-center text-gray-500">
                                        No beds found.
                                    </td>
                                </tr>
                            )}

                            {!loading &&
                                rows.map((b) => (
                                    <tr key={b.id} className="border-t">
                                        <td className="p-2 font-medium">{b.number}</td>
                                        <td className="p-2">{b.ward?.name || "-"}</td>
                                        <td className="p-2">
                        <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs">
                          {b.status}
                        </span>
                                        </td>
                                        <td className="p-2">
                                            <select
                                                className="border rounded-xl px-2 py-1 text-sm bg-white"
                                                value={b.status}
                                                onChange={(e) => updateStatus(b, e.target.value)}
                                            >
                                                {BED_STATUSES.map((s) => (
                                                    <option key={s} value={s}>
                                                        {s}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
}
