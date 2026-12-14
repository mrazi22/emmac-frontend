import Card from "./Card";
import Button from "./Button";
import type { AdmissionCharge } from "../../services/admissionCharges.api";

const money = (n: any) => `KES ${Number(n || 0).toLocaleString()}`;

// helper: normalize date key from backend
const chargeDateKey = (c: any) => String(c?.charge_date || c?.date || "").slice(0, 10);

export default function ChargesPanel({
                                         loading,
                                         charges,
                                         onAddCharge,
                                     }: {
    loading: boolean;
    charges: AdmissionCharge[];
    onAddCharge: () => void;
}) {
    const today = new Date();
    const toKey = (d: Date) => d.toISOString().slice(0, 10);
    const todayKey = toKey(today);

    const stayTotal = (charges || []).reduce((s, c) => s + Number(c.amount || 0), 0);
    const todayTotal = (charges || [])
        .filter((c) => chargeDateKey(c) === todayKey)
        .reduce((s, c) => s + Number(c.amount || 0), 0);

    // group by date desc
    const grouped = (charges || []).reduce((acc: Record<string, AdmissionCharge[]>, c) => {
        const k = chargeDateKey(c) || "unknown";
        acc[k] = acc[k] || [];
        acc[k].push(c);
        return acc;
    }, {});

    const dates = Object.keys(grouped).sort((a, b) => (a < b ? 1 : -1));

    const labelDate = (d: string) => {
        if (d === todayKey) return "Today";
        const y = new Date(today);
        y.setDate(today.getDate() - 1);
        if (d === toKey(y)) return "Yesterday";
        return d;
    };

    return (
        <Card>
            <div className="flex items-start justify-between">
                <div>
                    <div className="text-sm font-semibold text-gray-800">Charges</div>
                    <div className="text-xs text-gray-500 mt-1">
                        Stay total: <span className="font-semibold">{money(stayTotal)}</span> • Today:{" "}
                        <span className="font-semibold">{money(todayTotal)}</span>
                    </div>
                </div>

                <Button onClick={onAddCharge}>Add Charge</Button>
            </div>

            {loading && <div className="mt-3 text-sm text-gray-500">Loading charges...</div>}

            {!loading && (charges || []).length === 0 && (
                <div className="mt-3 text-sm text-gray-600">No charges recorded yet.</div>
            )}

            {!loading && (charges || []).length > 0 && (
                <div className="mt-4 space-y-4">
                    {dates.map((d) => (
                        <div key={d}>
                            <div className="text-xs text-gray-500 mb-2">{labelDate(d)}</div>

                            <div className="overflow-auto">
                                <table className="min-w-full text-sm">
                                    <thead className="text-left text-gray-500">
                                    <tr>
                                        <th className="p-2">Item</th>
                                        <th className="p-2">Category</th>
                                        <th className="p-2">Units</th>
                                        <th className="p-2">Unit price</th>
                                        <th className="p-2">Amount</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {(grouped[d] || []).map((c) => {
                                        // backend may return catalog OR catalog_item; prefer catalog
                                        const cat: any = (c as any).catalog || (c as any).catalog_item || null;

                                        return (
                                            <tr key={c.id} className="border-t">
                                                <td className="p-2">{cat?.name || "-"}</td>
                                                <td className="p-2 text-xs text-gray-600">{cat?.category || "-"}</td>
                                                <td className="p-2">{Number(c.units || 0)}</td>
                                                <td className="p-2">{money(cat?.unit_price)}</td>
                                                <td className="p-2 font-semibold">{money(c.amount)}</td>
                                            </tr>
                                        );
                                    })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </Card>
    );
}
