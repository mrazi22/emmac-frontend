import React, { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { WardsAPI, type Ward } from "../../services/wards.api";
import { CatalogAPI } from "../../services/catalog.api";
import type { CatalogItem } from "../../types/catalog";
import { useAuth } from "../../contexts/AuthContext";

/**
 * Admin bypass helper:
 * - Admins can do everything, even if permissions object is empty {}
 * - Non-admins must have explicit permission
 */
const useCan = () => {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};
    const isAdmin = auth?.user?.role === "admin";
    return (p?: string) => (isAdmin ? true : p ? !!perms[p] : true);
};

// ✅ supported charge kinds for wards (extend later)
type WardChargeKind = "ward_charge" | "bed_charge";

type WardCatalogItem = {
    catalog_id: string;
    kind: WardChargeKind;
};

const money = (n: any) => `KES ${Number(n || 0).toLocaleString()}`;

export default function AdminWardsPage() {
    const can = useCan();

    const canView = can("wards.view");
    const canCreate = can("wards.create");

    const [rows, setRows] = useState<Ward[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [name, setName] = useState("");
    const [active, setActive] = useState(true);

    // ✅ NEW: multi-catalog items
    const [items, setItems] = useState<WardCatalogItem[]>([]);

    // catalog state for dropdown + search
    const [catalog, setCatalog] = useState<CatalogItem[]>([]);
    const [catalogLoading, setCatalogLoading] = useState(false);

    const [catalogQuery, setCatalogQuery] = useState("");
    const [showCatalogDropdown, setShowCatalogDropdown] = useState(false);

    // ✅ NEW: when selecting from dropdown, choose kind
    const [pickKind, setPickKind] = useState<WardChargeKind>("ward_charge");

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const data = await WardsAPI.list();
            setRows(Array.isArray(data) ? data : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load wards");
            setRows([]);
        } finally {
            setLoading(false);
        }
    };

    const loadCatalog = async () => {
        setCatalogLoading(true);
        try {
            const data = await CatalogAPI.list();
            setCatalog(Array.isArray(data) ? data : []);
        } catch {
            setCatalog([]);
        } finally {
            setCatalogLoading(false);
        }
    };

    useEffect(() => {
        if (!canView) return;
        load();
        loadCatalog();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    const catalogById = useMemo(() => {
        const m = new Map<string, CatalogItem>();
        for (const c of catalog) m.set(c.id, c);
        return m;
    }, [catalog]);

    // ✅ Only show charge categories relevant for wards
    const isWardChargeItem = (c: any) => {
        const cat = String(c?.category || "").toLowerCase();
        return ["ward_charge", "bed_charge", "nursing_charge", "icu_charge"].includes(cat);
    };

    const filteredCatalog = useMemo(() => {
        const q = catalogQuery.trim().toLowerCase();

        const base = catalog
            .filter((c: any) => c?.active !== false)
            .filter((c: any) => isWardChargeItem(c));

        if (!q) return base.slice(0, 60);

        return base
            .filter((c: any) => {
                const name = String(c.name || "").toLowerCase();
                const code = String(c.code || "").toLowerCase();
                return name.includes(q) || code.includes(q);
            })
            .slice(0, 60);
    }, [catalog, catalogQuery]);

    const addCatalogItem = (catalogId: string, kind: WardChargeKind) => {
        setErr(null);

        // avoid duplicates of same kind+catalog
        const exists = items.some((x) => x.catalog_id === catalogId && x.kind === kind);
        if (exists) return;

        setItems((prev) => [...prev, { catalog_id: catalogId, kind }]);
    };

    const removeCatalogItem = (catalogId: string, kind: WardChargeKind) => {
        setItems((prev) => prev.filter((x) => !(x.catalog_id === catalogId && x.kind === kind)));
    };

    const selectedItemsPopulated = useMemo(() => {
        return items.map((it) => {
            const c = catalogById.get(it.catalog_id) || null;
            const unit = Number((c as any)?.unit_price ?? 0) || 0;
            return { ...it, catalog: c, unit_price: unit };
        });
    }, [items, catalogById]);

    const perDayTotal = useMemo(() => {
        return selectedItemsPopulated.reduce((sum, it) => sum + (it.unit_price || 0), 0);
    }, [selectedItemsPopulated]);

    const create = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);

        if (!canCreate) return setErr("You don’t have access to create wards.");
        if (!name.trim()) return setErr("Ward name is required");
        if (items.length === 0) return setErr("Add at least one ward charge item.");

        setSaving(true);
        try {
            // ✅ send new multi-format
            await WardsAPI.create({
                name: name.trim(),
                active,
                catalog_items: items.map((x) => ({
                    catalog_id: x.catalog_id,
                    kind: x.kind,
                })),
            } as any);

            setName("");
            setActive(true);
            setItems([]);
            setCatalogQuery("");
            setShowCatalogDropdown(false);
            setPickKind("ward_charge");

            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to create ward");
        } finally {
            setSaving(false);
        }
    };

    const tableRows = useMemo(() => rows, [rows]);

    if (!canView) {
        return (
            <Card>
                <div className="text-sm text-gray-600">You don’t have access to view wards.</div>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Wards</div>
                    <div className="text-xs text-gray-500">Create and manage hospital wards.</div>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={loadCatalog} disabled={catalogLoading}>
                        {catalogLoading ? "Loading catalog..." : "Refresh catalog"}
                    </Button>
                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh wards"}
                    </Button>
                </div>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* ---------------- CREATE ---------------- */}
                <Card>
                    <div className="flex items-center justify-between">
                        <div className="text-lg font-semibold">Create ward</div>
                        {!canCreate && <span className="text-xs text-gray-400">Read-only</span>}
                    </div>

                    <form onSubmit={create} className="mt-4 space-y-3">
                        <Input
                            placeholder="Ward name (e.g. Male Ward)"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            disabled={!canCreate}
                        />

                        {/* ✅ kind picker */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <div className="text-xs text-gray-600 mb-1">Charge type</div>
                                <select
                                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm bg-white"
                                    value={pickKind}
                                    onChange={(e) => setPickKind(e.target.value as WardChargeKind)}
                                    disabled={!canCreate}
                                >
                                    <option value="ward_charge">Ward charge</option>
                                    <option value="bed_charge">Bed charge</option>
                                </select>
                            </div>

                            <div>
                                <div className="text-xs text-gray-600 mb-1">Search catalog item</div>
                                <Input
                                    placeholder="Search catalog (code or name)..."
                                    value={catalogQuery}
                                    onChange={(e) => {
                                        setCatalogQuery(e.target.value);
                                        setShowCatalogDropdown(true);
                                    }}
                                    onFocus={() => setShowCatalogDropdown(true)}
                                    disabled={!canCreate || catalogLoading}
                                />
                            </div>
                        </div>

                        {/* dropdown */}
                        <div className="relative">
                            {showCatalogDropdown && canCreate && (
                                <div className="absolute z-20 mt-2 w-full rounded-xl border border-gray-200 bg-white shadow-lg max-h-72 overflow-auto">
                                    {filteredCatalog.length === 0 ? (
                                        <div className="p-3 text-sm text-gray-500">No matches.</div>
                                    ) : (
                                        filteredCatalog.map((c: any) => (
                                            <button
                                                key={c.id}
                                                type="button"
                                                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                                                onClick={() => {
                                                    addCatalogItem(c.id, pickKind);
                                                    setCatalogQuery("");
                                                    setShowCatalogDropdown(false);
                                                }}
                                            >
                                                <div className="font-medium text-gray-800">
                                                    {c.code ? `${c.code} — ` : ""}
                                                    {c.name}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    Category: {String(c.category || "")} • Unit price: KES{" "}
                                                    {Number(c.unit_price || 0).toFixed(2)}
                                                </div>
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}

                            {showCatalogDropdown && (
                                <div className="fixed inset-0 z-10" onClick={() => setShowCatalogDropdown(false)} />
                            )}
                        </div>

                        {/* selected items */}
                        <Card>
                            <div className="text-sm font-semibold text-gray-800">Selected charges</div>
                            <div className="text-xs text-gray-500 mt-1">
                                Add ward charge + bed charge to bill both automatically per day.
                            </div>

                            {selectedItemsPopulated.length === 0 ? (
                                <div className="mt-3 text-sm text-gray-500">No charge items selected yet.</div>
                            ) : (
                                <div className="mt-3 space-y-2">
                                    {selectedItemsPopulated.map((it) => (
                                        <div
                                            key={`${it.kind}:${it.catalog_id}`}
                                            className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2"
                                        >
                                            <div>
                                                <div className="text-sm font-medium text-gray-800">
                                                    {it.catalog?.code ? `${(it.catalog as any).code} — ` : ""}
                                                    {(it.catalog as any)?.name || "Unknown item"}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    Type: <span className="font-medium">{it.kind}</span> • Unit:{" "}
                                                    <span className="font-medium">{money(it.unit_price)}</span>
                                                </div>
                                            </div>

                                            <Button
                                                type="button"
                                                variant="danger"
                                                onClick={() => removeCatalogItem(it.catalog_id, it.kind)}
                                                disabled={!canCreate}
                                            >
                                                Remove
                                            </Button>
                                        </div>
                                    ))}

                                    <div className="pt-2 text-right text-sm font-semibold">
                                        Total per day: {money(perDayTotal)}
                                    </div>
                                </div>
                            )}
                        </Card>

                        <label className="flex items-center gap-2 text-sm text-gray-700">
                            <input
                                type="checkbox"
                                checked={active}
                                onChange={(e) => setActive(e.target.checked)}
                                disabled={!canCreate}
                            />
                            Active
                        </label>

                        <Button type="submit" disabled={!canCreate || saving}>
                            {saving ? "Saving..." : "Create ward"}
                        </Button>
                    </form>
                </Card>

                {/* ---------------- LIST ---------------- */}
                <Card>
                    <div className="text-lg font-semibold">All wards</div>

                    <div className="overflow-auto mt-4">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-gray-500">
                            <tr>
                                <th className="p-2">Name</th>
                                <th className="p-2">Active</th>
                                <th className="p-2">Charges</th>
                            </tr>
                            </thead>

                            <tbody>
                            {loading && (
                                <tr>
                                    <td colSpan={3} className="p-4 text-center text-gray-500">
                                        Loading...
                                    </td>
                                </tr>
                            )}

                            {!loading && tableRows.length === 0 && (
                                <tr>
                                    <td colSpan={3} className="p-4 text-center text-gray-500">
                                        No wards found.
                                    </td>
                                </tr>
                            )}

                            {!loading &&
                                tableRows.map((w: any) => {
                                    const multi = Array.isArray(w.catalog_items) && w.catalog_items.length > 0;

                                    return (
                                        <tr key={w.id} className="border-t align-top">
                                            <td className="p-2 font-medium">{w.name}</td>
                                            <td className="p-2">{w.active ? "Yes" : "No"}</td>

                                            <td className="p-2 text-xs text-gray-600">
                                                {/* ✅ new */}
                                                {multi ? (
                                                    <div className="space-y-1">
                                                        {w.catalog_items.map((ci: any, idx: number) => (
                                                            <div key={idx}>
                                                                <span className="font-medium">{String(ci.kind || "charge")}:</span>{" "}
                                                                {ci.catalog
                                                                    ? `${ci.catalog.code ? `${ci.catalog.code} — ` : ""}${ci.catalog.name}`
                                                                    : "—"}
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    // ✅ legacy
                                                    <span>
                              {w.catalog
                                  ? `${(w.catalog as any).code} — ${(w.catalog as any).name}`
                                  : "-"}
                            </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>

            <Card>
                <div className="text-xs text-gray-500">
                    Tip: Admins bypass permission checks. Non-admins require{" "}
                    <span className="font-medium">wards.view</span> and{" "}
                    <span className="font-medium">wards.create</span>.
                </div>
            </Card>
        </div>
    );
}
