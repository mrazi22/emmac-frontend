import Card from "./Card";
import Button from "./Button";
import type { Admission } from "../../services/admissions.api";
import InsuranceBadge from "./InsuranceBadge";
import { fullName } from "../../utils/admissions.helpers";

type Props = {
    loading: boolean;
    q: string;
    setQ: (v: string) => void;
    rows: Admission[];
    canDischarge: boolean;
    dischargingId: string | null;
    onOpen: (a: Admission) => void;
    onDischarge: (a: Admission) => void;
    onCare?: (a: Admission) => void; // ✅ new
};

export default function CurrentAdmissionsTable(props: Props) {
    const {
        loading,
        q,
        setQ,
        rows,
        canDischarge,
        dischargingId,
        onOpen,
        onDischarge,
        onCare, // ✅ new
    } = props;

    return (
        <Card>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold">Current admissions</h2>
                    <div className="text-xs text-gray-500">Active admitted patients.</div>
                </div>

                <div className="flex items-center gap-2">
                    <input
                        className="h-10 w-[260px] rounded-xl border border-gray-200 px-3 text-sm outline-none focus:ring-2 focus:ring-green-200"
                        placeholder="Search current admissions..."
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                    />
                    <div className="text-xs text-gray-500">
                        Showing <span className="font-semibold">{rows.length}</span>
                    </div>
                </div>
            </div>

            <div className="overflow-auto mt-4">
                <table className="min-w-full text-sm">
                    <thead className="text-left text-gray-500">
                    <tr>
                        <th className="p-2">Patient</th>
                        <th className="p-2">Visit #</th>
                        <th className="p-2">Ward</th>
                        <th className="p-2">Bed</th>
                        <th className="p-2">Insurance</th>
                        <th className="p-2">Status</th>
                        <th className="p-2">Admitted at</th>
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
                                No current admissions found.
                            </td>
                        </tr>
                    )}

                    {!loading &&
                        (rows as any[]).map((a: any) => {
                            const v = a?.note?.triage?.visit;
                            const p = v?.patient;

                            return (
                                <tr key={a.id} className="border-t">
                                    <td className="p-2">
                                        <div className="font-medium">{fullName(p)}</div>
                                        <div className="text-xs text-gray-500">
                                            {p?.patient_no || "-"} • {p?.phone || "-"}
                                        </div>
                                    </td>

                                    <td className="p-2">{v?.visit_number || "-"}</td>
                                    <td className="p-2">{a?.ward?.name || "-"}</td>
                                    <td className="p-2">{a?.bed?.number || "-"}</td>

                                    <td className="p-2">
                                        <InsuranceBadge insurance={a?.insurance} />
                                    </td>

                                    <td className="p-2">
                      <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs">
                        {a?.status || "-"}
                      </span>
                                    </td>

                                    <td className="p-2 text-xs text-gray-500">
                                        {a?.admitted_at ? new Date(a.admitted_at).toLocaleString() : "-"}
                                    </td>

                                    <td className="p-2">
                                        <div className="flex items-center gap-2 justify-end">
                                            <Button variant="ghost" onClick={() => onOpen(a)}>
                                                Open
                                            </Button>

                                            <Button
                                                variant="ghost"
                                                onClick={() => onCare?.(a)}
                                                disabled={!a?.id}
                                            >
                                                Care
                                            </Button>

                                            {canDischarge && (
                                                <Button
                                                    variant="danger"
                                                    onClick={() => onDischarge(a)}
                                                    disabled={dischargingId === (a as any).id}
                                                >
                                                    {dischargingId === (a as any).id
                                                        ? "Discharging..."
                                                        : "Discharge"}
                                                </Button>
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
    );
}
