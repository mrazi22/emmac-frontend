import { useMemo, useState } from "react";
import Modal from "./Modal";
import Card from "./Card";
import Button from "./Button";
import Input from "./Input";

const money = (n: any) => `KES ${Number(n || 0).toLocaleString()}`;

type CatalogItem = {
    id: string;
    name: string;
    category: string;
    unit_price: any;
    active?: boolean;
};

const CATEGORIES = [
    { key: "ward_charge", label: "Ward charge" },
    { key: "nursing_charge", label: "Nursing charge" },
    { key: "procedure", label: "Procedure" },
    { key: "pharmacy_drug", label: "Pharmacy drug" },
];

type ChargeItem = { id: string; units: number };

export default function AddChargeModal({
                                           open,
                                           onClose,
                                           catalog,
                                           busy,
                                           onCreate,
                                       }: {
    open: boolean;
    onClose: () => void;
    catalog: CatalogItem[];
    busy: boolean;
    onCreate: (payload: { catalog_id: string; units: number; date: string }) => Promise<any> | any;
}) {
    const [category, setCategory] = useState<string>("ward_charge");
    const [q, setQ] = useState("");
    const [items, setItems] = useState<ChargeItem[]>([]);

    const todayKey = new Date().toISOString().slice(0, 10);

    /* ---------- catalog helpers ---------- */

    const filteredCatalog = useMemo(() => {
        const s = q.trim().toLowerCase();
        return (catalog || [])
            .filter((c) => (c?.active === undefined ? true : !!c.active))
            .filter((c) => String(c.category || "") === String(category))
            .filter((c) => (!s ? true : String(c.name || "").toLowerCase().includes(s)))
            .slice(0, 50);
    }, [catalog, category, q]);

    const unitPrice = (id: string) =>
        Number((catalog || []).find((c) => c.id === id)?.unit_price || 0) || 0;

    const isSelected = (id: string) => items.some((x) => x.id === id);

    /* ---------- item helpers ---------- */

    const addItem = (id: string) => {
        if (!id) return;
        setItems((prev) => (prev.some((x) => x.id === id) ? prev : [...prev, { id, units: 1 }]));
    };

    const updateUnits = (id: string, units: number) => {
        setItems((prev) =>
            prev.map((x) => (x.id === id ? { ...x, units: Math.max(1, units || 1) } : x))
        );
    };

    const removeItem = (id: string) => {
        setItems((prev) => prev.filter((x) => x.id !== id));
    };

    const total = useMemo(
        () => items.reduce((s, i) => s + Math.max(1, i.units) * unitPrice(i.id), 0),
        [items, catalog]
    );

    /* ---------- submit (✅ awaited) ---------- */

    const submit = async () => {
        if (items.length === 0) return;

        // ✅ make sure we actually call & await the endpoint per item
        for (const i of items) {
            await onCreate({
                catalog_id: i.id,
                units: Math.max(1, i.units),
                date: todayKey,
            });
        }

        setItems([]);
        setQ("");
        onClose();
    };

    return (
        <Modal open={open} title="Add Charges" onClose={onClose}>
            <div className="space-y-4">
                <Card>
                    {/* Category + Search */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <div className="text-xs text-gray-600">Category</div>
                            <select
                                className="w-full rounded-xl border px-3 py-2 text-sm"
                                value={category}
                                onChange={(e) => {
                                    setCategory(e.target.value);
                                    setQ("");
                                    setItems([]); // keep your behavior (optional)
                                }}
                                disabled={busy}
                            >
                                {CATEGORIES.map((c) => (
                                    <option key={c.key} value={c.key}>
                                        {c.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <div className="text-xs text-gray-600">Search item</div>
                            <Input
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder="Type item name..."
                                disabled={busy}
                            />
                        </div>
                    </div>

                    {/* ✅ Search results list (available items under category) */}
                    <div className="mt-3">
                        <div className="text-xs text-gray-600 mb-1">Available items</div>

                        {filteredCatalog.length === 0 ? (
                            <div className="text-sm text-gray-500">
                                No items found in this category{q ? " for that search." : "."}
                            </div>
                        ) : (
                            <div className="max-h-56 overflow-auto rounded-xl border divide-y">
                                {filteredCatalog.map((c) => (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => addItem(c.id)}
                                        disabled={busy || isSelected(c.id)}
                                        className={`w-full text-left px-3 py-2 transition ${
                                            isSelected(c.id)
                                                ? "bg-gray-50 text-gray-400 cursor-not-allowed"
                                                : "hover:bg-gray-50"
                                        }`}
                                    >
                                        <div className="text-sm font-medium">{c.name}</div>
                                        <div className="text-xs text-gray-500">
                                            {money(c.unit_price)}
                                            {isSelected(c.id) ? " • added" : ""}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="text-[11px] text-gray-500 mt-1">
                            Tip: click an item to add it below, then adjust units.
                        </div>
                    </div>

                    {/* Items list */}
                    <div className="mt-4 space-y-2">
                        {items.length === 0 ? (
                            <div className="text-sm text-gray-500">No charges added yet.</div>
                        ) : (
                            items.map((it) => {
                                const c = (catalog || []).find((x) => x.id === it.id);
                                const price = unitPrice(it.id);

                                return (
                                    <div key={it.id} className="flex items-center gap-2 border rounded-xl px-3 py-2">
                                        <div className="flex-1">
                                            <div className="text-sm font-medium">{c?.name || it.id}</div>
                                            <div className="text-xs text-gray-500">
                                                Unit: {money(price)} • Line: {money(price * Math.max(1, it.units))}
                                            </div>
                                        </div>

                                        <Input
                                            type="number"
                                            min={1}
                                            className="w-20"
                                            value={String(it.units)}
                                            onChange={(e) => updateUnits(it.id, Number(e.target.value))}
                                            disabled={busy}
                                        />

                                        <button
                                            type="button"
                                            className="text-sm text-red-600"
                                            onClick={() => removeItem(it.id)}
                                            disabled={busy}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Total */}
                    <div className="mt-3 text-sm">
                        <b>Total:</b> {money(total)}
                    </div>
                </Card>

                {/* Actions */}
                <div className="flex items-center gap-2">
                    <Button onClick={submit} disabled={busy || items.length === 0}>
                        {busy ? "Saving..." : "Post charges"}
                    </Button>
                    <Button variant="ghost" onClick={onClose} disabled={busy}>
                        Cancel
                    </Button>
                </div>

                <div className="text-xs text-gray-500">
                    Charges are computed from units × unit price (not editable).
                </div>
            </div>
        </Modal>
    );
}
