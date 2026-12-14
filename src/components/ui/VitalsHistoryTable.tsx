import Card from "./Card";
import type { AdmissionVital } from "../../types/admissionCare.types";

const who = (u?: any) => u?.username || u?.email || [u?.first, u?.last].filter(Boolean).join(" ") || "-";

export default function VitalsHistoryTable({
                                               items,
                                               loading,
                                           }: {
    items: AdmissionVital[];
    loading: boolean;
}) {
    return (
        <Card>
            <div className="text-sm font-semibold text-gray-800">Vitals history</div>

            {loading && <div className="mt-2 text-sm text-gray-500">Loading vitals...</div>}

            {!loading && items.length === 0 && (
                <div className="mt-2 text-sm text-gray-600">No vitals recorded yet.</div>
            )}

            {!loading && items.length > 0 && (
                <div className="overflow-auto mt-3">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Recorded</th>
                            <th className="p-2">By</th>
                            <th className="p-2">Temp</th>
                            <th className="p-2">BP</th>
                            <th className="p-2">Pulse</th>
                            <th className="p-2">Resp</th>
                            <th className="p-2">SpO₂</th>
                            <th className="p-2">Weight</th>
                            <th className="p-2">Notes</th>
                        </tr>
                        </thead>
                        <tbody>
                        {items.map((v) => (
                            <tr key={v.id} className="border-t">
                                <td className="p-2 text-xs text-gray-600">
                                    {v.recorded_at ? new Date(v.recorded_at).toLocaleString() : "-"}
                                </td>
                                <td className="p-2">{who(v.created_by)}</td>
                                <td className="p-2">{v.temperature ?? "-"}</td>
                                <td className="p-2">
                                    {v.bp_systolic ?? "-"} / {v.bp_diastolic ?? "-"}
                                </td>
                                <td className="p-2">{v.pulse ?? "-"}</td>
                                <td className="p-2">{v.resp_rate ?? "-"}</td>
                                <td className="p-2">{v.spo2 ?? "-"}</td>
                                <td className="p-2">{v.weight_kg ?? "-"}</td>
                                <td className="p-2 text-xs text-gray-600 whitespace-pre-wrap">{v.notes ?? ""}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Card>
    );
}
