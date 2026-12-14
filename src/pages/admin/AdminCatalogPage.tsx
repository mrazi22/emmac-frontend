import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { CatalogAPI } from "../../services/catalog.api";
import type {
    CatalogItem,
    CreateCatalogReq,
    CatalogCategory,
} from "../../types/catalog";

const CATEGORIES: CatalogCategory[] = [
    "registration_fee",
    // inpatient
    "ward_charge",
    "bed_charge",
    "nursing_charge",
    "icu_charge",

    // pharmacy / supplies
    "pharmacy_drug",
    "pharmacy_supply",

    // ✅ NEW: internal (non-billable) pharmacy items users can requisition
    "pharmacy_internal" as any,

    // procedures / clinical services
    "procedure",
    "injection",
    "dressing",
    "suturing",
    "theatre",
    "anaesthesia",
    "physiotherapy",

    // lab & diagnostics
    "lab_test",
];

// ✅ Stock-controlled categories (inventory quantity)
const STOCK_CATEGORIES: CatalogCategory[] = [
    "pharmacy_drug",
    "pharmacy_supply",
    "pharmacy_internal" as any, // ✅ treat internal items as stock too
];

const isStockItem = (category: any) =>
    STOCK_CATEGORIES.includes(String(category) as CatalogCategory);

export default function AdminCatalogPage() {
    const [items, setItems] = useState<CatalogItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [err, setErr] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Create form
    const [form, setForm] = useState<CreateCatalogReq>({
        code: "",
        name: "",
        category: "pharmacy_drug",
        unit_price: 0,
        active: true,
        quantity: 0, // only used when stock category
    });

    // Edit modal state
    const [editOpen, setEditOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
    const [editPatch, setEditPatch] = useState<Partial<CreateCatalogReq>>({
        code: "",
        name: "",
        category: "pharmacy_drug",
        unit_price: 0,
        active: true,
        quantity: 0,
    });

    // ✅ NEW: Request Internal Item modal preview list (so Admin can see what users will see)
    // If you already have this modal elsewhere, just reuse the same "internalRows" memo
    const [internalModalOpen, setInternalModalOpen] = useState(false);
    const [internalSearch, setInternalSearch] = useState("");

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const data = await CatalogAPI.list();
            setItems(Array.isArray(data) ? data : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load catalog");
            setItems([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    // Auto-hide + auto-clear quantity when category changes (Create)
    useEffect(() => {
        if (!isStockItem(form.category)) {
            setForm((f) => ({ ...f, quantity: undefined } as any));
        } else {
            if ((form as any).quantity === undefined || (form as any).quantity === null) {
                setForm((f) => ({ ...f, quantity: 0 } as any));
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form.category]);

    const onCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);
        setSuccess(null);

        if (!form.code.trim()) return setErr("Code is required (e.g. REG-FEE).");
        if (!form.name.trim()) return setErr("Name is required.");

        // ✅ Allow unit_price=0 for pharmacy_internal if you want (since it's non-billable)
        const cat = String(form.category || "");
        const isInternal = cat === "pharmacy_internal";

        if (!isInternal) {
            if (!Number.isFinite(form.unit_price) || form.unit_price <= 0) {
                return setErr("Unit price must be > 0.");
            }
        }

        const payload: any = {
            ...form,
            code: form.code.trim().toUpperCase(),
            name: form.name.trim(),
            unit_price: Number(form.unit_price || 0),
            active: !!form.active,
        };

        if (isStockItem(form.category)) {
            payload.quantity = Math.max(0, Number((form as any).quantity ?? 0));
        } else {
            payload.quantity = undefined;
        }

        setSaving(true);
        try {
            const created = await CatalogAPI.create(payload);

            setSuccess(`Created: ${created.code} — ${created.name}`);
            setForm({
                code: "",
                name: "",
                category: "pharmacy_drug",
                unit_price: 0,
                active: true,
                quantity: 0,
            });

            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to create item");
        } finally {
            setSaving(false);
        }
    };

    // Open edit modal
    const openEdit = (it: CatalogItem) => {
        setErr(null);
        setSuccess(null);
        setEditingItem(it);
        setEditPatch({
            code: it.code,
            name: it.name,
            category: it.category as any,
            unit_price: Number(it.unit_price),
            active: it.active,
            quantity: (it as any).quantity ?? undefined,
        });
        setEditOpen(true);
    };

    const closeEdit = () => {
        setEditOpen(false);
        setEditingItem(null);
        setEditPatch({
            code: "",
            name: "",
            category: "pharmacy_drug",
            unit_price: 0,
            active: true,
            quantity: 0,
        });
    };

    // Auto-clear quantity when editing category changes
    useEffect(() => {
        if (!editOpen) return;

        if (!isStockItem(editPatch.category)) {
            setEditPatch((p) => ({ ...p, quantity: undefined } as any));
        } else {
            if ((editPatch as any).quantity === undefined || (editPatch as any).quantity === null) {
                setEditPatch((p) => ({ ...p, quantity: 0 } as any));
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editOpen, editPatch.category]);

    const saveEdit = async () => {
        if (!editingItem?.id) return;

        setErr(null);
        setSuccess(null);

        if (!String(editPatch.code || "").trim()) return setErr("Code is required.");
        if (!String(editPatch.name || "").trim()) return setErr("Name is required.");

        const cat = String(editPatch.category || "");
        const isInternal = cat === "pharmacy_internal";

        if (!isInternal) {
            if (!Number.isFinite(Number(editPatch.unit_price)) || Number(editPatch.unit_price) <= 0) {
                return setErr("Unit price must be > 0.");
            }
        }

        setSaving(true);
        try {
            const patch: any = {
                ...editPatch,
                code: String(editPatch.code || "").trim().toUpperCase(),
                name: String(editPatch.name || "").trim(),
                unit_price: Number(editPatch.unit_price || 0),
                active: !!editPatch.active,
            };

            if (isStockItem(editPatch.category)) {
                patch.quantity = Math.max(0, Number((editPatch as any).quantity ?? 0));
            } else {
                patch.quantity = undefined;
            }

            await CatalogAPI.update(editingItem.id, patch);

            setSuccess("Item updated.");
            closeEdit();
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to update item");
        } finally {
            setSaving(false);
        }
    };

    const onDelete = async (it: CatalogItem) => {
        const ok = window.confirm(`Delete ${it.code} — ${it.name}? This cannot be undone.`);
        if (!ok) return;

        setErr(null);
        setSuccess(null);
        setDeletingId(it.id);

        try {
            await CatalogAPI.remove(it.id);
            setSuccess(`Deleted: ${it.code}`);
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to delete item");
        } finally {
            setDeletingId(null);
        }
    };

    const rows = useMemo(() => items, [items]);

    // ✅ INTERNAL MODAL rows = ACTIVE + category == pharmacy_internal
    const internalRows = useMemo(() => {
        const needle = internalSearch.trim().toLowerCase();
        return (items || [])
            .filter((it: any) => !!it?.active)
            .filter((it: any) => String(it?.category || "") === "pharmacy_internal")
            .filter((it: any) => {
                if (!needle) return true;
                return (
                    String(it?.code || "").toLowerCase().includes(needle) ||
                    String(it?.name || "").toLowerCase().includes(needle)
                );
            })
            .sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
    }, [items, internalSearch]);

    // @ts-ignore
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Catalog</div>
                    <div className="text-xs text-gray-500">
                        Manage hospital items (drugs, procedures, registration fee, wards…)
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={() => setInternalModalOpen(true)}>
                        Preview Internal Items
                    </Button>

                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh"}
                    </Button>
                </div>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}
            {success && <div className="text-sm text-wa-green">{success}</div>}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Create */}
                <Card>
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Add catalog item</h2>
                        <span className="text-xs text-gray-400">Admin</span>
                    </div>

                    <form onSubmit={onCreate} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Code */}
                        <div>
                            <div className="text-xs text-gray-600 mb-1">Item code</div>
                            <Input
                                placeholder="e.g. REG-FEE"
                                value={form.code}
                                onChange={(e) => setForm({ ...form, code: e.target.value })}
                            />
                        </div>

                        {/* Name */}
                        <div>
                            <div className="text-xs text-gray-600 mb-1">Item name</div>
                            <Input
                                placeholder="e.g. Registration Fee"
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </div>

                        {/* Category */}
                        <div>
                            <div className="text-xs text-gray-600 mb-1">Category</div>
                            <select
                                className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm bg-white"
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value as any })}
                            >
                                {CATEGORIES.map((c) => (
                                    <option key={String(c)} value={String(c)}>
                                        {String(c)}
                                    </option>
                                ))}
                                <option value="other">other</option>
                            </select>

                            <div className="text-[11px] text-gray-400 mt-1">
                                Use <b>pharmacy_internal</b> for internal non-billable requisition items.
                            </div>
                        </div>

                        {/* Unit price */}
                        <div>
                            <div className="text-xs text-gray-600 mb-1">Unit price (KES)</div>
                            <Input
                                type="number"
                                placeholder="e.g. 500"
                                value={String(form.unit_price)}
                                onChange={(e) => setForm({ ...form, unit_price: Number(e.target.value) })}
                            />
                            {String(form.category) === "pharmacy_internal" && (
                                <div className="text-[11px] text-gray-400 mt-1">
                                    Tip: You can keep this as <b>0</b> for internal items (non-billable).
                                </div>
                            )}
                        </div>

                        {/* Quantity only for stock */}
                        {isStockItem(form.category) && (
                            <div>
                                <div className="text-xs text-gray-600 mb-1">Quantity / Stock</div>
                                <Input
                                    type="number"
                                    min={0}
                                    placeholder="e.g. 100"
                                    value={String((form as any).quantity ?? 0)}
                                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) } as any)}
                                />
                                <div className="text-[11px] text-gray-400 mt-1">Only for stock items.</div>
                            </div>
                        )}

                        {/* Active */}
                        <div className="flex items-center gap-2 mt-6">
                            <input
                                id="active"
                                type="checkbox"
                                className="h-4 w-4"
                                checked={!!form.active}
                                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                            />
                            <label htmlFor="active" className="text-sm text-gray-700">
                                Active
                            </label>
                        </div>

                        {/* Submit */}
                        <div className="md:col-span-2 flex items-center gap-3 mt-2">
                            <Button type="submit" disabled={saving}>
                                {saving ? "Saving..." : "Create item"}
                            </Button>
                        </div>
                    </form>
                </Card>

                {/* List */}
                <Card>
                    <h2 className="text-lg font-semibold">All items</h2>

                    <div className="overflow-auto mt-4">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-gray-500">
                            <tr>
                                <th className="p-2">Code</th>
                                <th className="p-2">Name</th>
                                <th className="p-2">Category</th>
                                <th className="p-2">Price</th>
                                <th className="p-2">Qty</th>
                                <th className="p-2">Active</th>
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
                                        No items found.
                                    </td>
                                </tr>
                            )}

                            {!loading &&
                                rows.map((it: any) => (
                                    <tr key={it.id} className="border-t">
                                        <td className="p-2 font-medium">{it.code}</td>
                                        <td className="p-2">{it.name}</td>
                                        <td className="p-2">
                                            {it.category}
                                            {String(it.category) === "pharmacy_internal" && (
                                                <div className="space-y-0.5">
                                                    <div className="text-[11px] text-gray-400">internal</div>
                                                    <div className="text-xs text-gray-500">
                                                        Stock: {it.quantity ?? 0}
                                                    </div>
                                                </div>
                                            )}
                                        </td>

                                        <td className="p-2">{it.unit_price}</td>
                                        <td className="p-2">{it.quantity ?? "—"}</td>
                                        <td className="p-2">
                                            <span className="text-xs">{it.active ? "Yes" : "No"}</span>
                                        </td>
                                        <td className="p-2">
                                            <div className="flex items-center gap-2">
                                                <Button variant="ghost" onClick={() => openEdit(it)}>
                                                    Edit
                                                </Button>

                                                <Button
                                                    variant="danger"
                                                    onClick={() => onDelete(it)}
                                                    disabled={deletingId === it.id || saving}
                                                >
                                                    {deletingId === it.id ? "Deleting..." : "Delete"}
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>

            {/* EDIT MODAL */}
            <Modal open={editOpen} title="Edit catalog item" onClose={closeEdit}>
                {!editingItem ? null : (
                    <div className="space-y-4">
                        <Card>
                            <div className="text-sm font-semibold text-gray-700">
                                {editingItem.code} — {editingItem.name}
                            </div>
                            <div className="text-xs text-gray-500">ID: {editingItem.id}</div>

                            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <div className="text-xs text-gray-600">Code</div>
                                    <Input
                                        value={String(editPatch.code || "")}
                                        onChange={(e) => setEditPatch({ ...editPatch, code: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <div className="text-xs text-gray-600">Name</div>
                                    <Input
                                        value={String(editPatch.name || "")}
                                        onChange={(e) => setEditPatch({ ...editPatch, name: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <div className="text-xs text-gray-600">Category</div>
                                    <select
                                        className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm bg-white"
                                        value={String(editPatch.category || "")}
                                        onChange={(e) => setEditPatch({ ...editPatch, category: e.target.value as any })}
                                    >
                                        {CATEGORIES.map((c) => (
                                            <option key={String(c)} value={String(c)}>
                                                {String(c)}
                                            </option>
                                        ))}
                                        <option value="other">other</option>
                                    </select>
                                </div>

                                <div>
                                    <div className="text-xs text-gray-600">Unit price (KES)</div>
                                    <Input
                                        type="number"
                                        value={String(editPatch.unit_price ?? "")}
                                        onChange={(e) => setEditPatch({ ...editPatch, unit_price: Number(e.target.value) })}
                                    />
                                    {String(editPatch.category) === "pharmacy_internal" && (
                                        <div className="text-[11px] text-gray-400 mt-1">
                                            Internal items can have price 0 (non-billable).
                                        </div>
                                    )}
                                </div>

                                {/* Quantity only for stock */}
                                {isStockItem(editPatch.category) && (
                                    <div>
                                        <div className="text-xs text-gray-600">Quantity</div>
                                        <Input
                                            type="number"
                                            min={0}
                                            value={String((editPatch as any).quantity ?? 0)}
                                            onChange={(e) => setEditPatch({ ...editPatch, quantity: Number(e.target.value) } as any)}
                                        />
                                    </div>
                                )}

                                <div className="flex items-center gap-2 mt-6">
                                    <input
                                        id="edit-active"
                                        type="checkbox"
                                        className="h-4 w-4"
                                        checked={!!editPatch.active}
                                        onChange={(e) => setEditPatch({ ...editPatch, active: e.target.checked })}
                                    />
                                    <label htmlFor="edit-active" className="text-sm text-gray-700">
                                        Active
                                    </label>
                                </div>
                            </div>

                            <div className="mt-5 flex items-center justify-end gap-2">
                                <Button variant="ghost" onClick={closeEdit} disabled={saving}>
                                    Cancel
                                </Button>
                                <Button onClick={saveEdit} disabled={saving}>
                                    {saving ? "Saving..." : "Save changes"}
                                </Button>
                            </div>
                        </Card>
                    </div>
                )}
            </Modal>

            {/* ✅ PREVIEW: what users will see in "Request Internal Item" modal */}
            <Modal open={internalModalOpen} title="Request Internal Item (Preview)" onClose={() => setInternalModalOpen(false)}>
                <div className="space-y-3">
                    <div className="text-xs text-gray-600">Search internal pharmacy items</div>
                    <Input
                        placeholder="Search by code or name…"
                        value={internalSearch}
                        onChange={(e) => setInternalSearch(e.target.value)}
                    />

                    <div className="overflow-auto">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-gray-500">
                            <tr>
                                <th className="p-2">Code</th>
                                <th className="p-2">Name</th>
                                <th className="p-2">Stock</th>
                                <th className="p-2">Active</th>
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

                            {!loading && internalRows.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="p-4 text-center text-gray-500">
                                        No pharmacy_internal items yet. Create some in Catalog.
                                    </td>
                                </tr>
                            )}

                            {!loading &&
                                internalRows.map((it: any) => (
                                    <tr key={it.id} className="border-t">
                                        <td className="p-2 font-medium">{it.code}</td>
                                        <td className="p-2">{it.name}</td>
                                        <td className="p-2">{it.quantity ?? "—"}</td>
                                        <td className="p-2">{it.active ? "Yes" : "No"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="text-[11px] text-gray-500">
                        Users should only be able to requisition items where <code>category=pharmacy_internal</code> and{" "}
                        <code>active=true</code>.
                    </div>

                    <div className="flex justify-end">
                        <Button variant="ghost" onClick={() => setInternalModalOpen(false)}>
                            Close
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
