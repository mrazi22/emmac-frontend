// src/pages/app/UserDashboard.tsx
import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";

import { useAuth } from "../../contexts/AuthContext";
import { CatalogAPI } from "../../services/catalog.api";
import { OrdersAPI } from "../../services/orders.api";

/* ---------- helpers ---------- */

const norm = (v: any) => String(v ?? "").trim().toLowerCase();

const isArchivedInternal = (o: any) => {
    const s = norm(o?.status);
    return ["received", "completed", "cancelled", "rejected"].includes(s);
};

export default function UserDashboard() {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};
    const enabledCount = Object.values(perms).filter(Boolean).length;

    const myId = auth?.user?.id;

    // catalog + orders
    const [catalog, setCatalog] = useState<any[]>([]);
    const [myInternal, setMyInternal] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // modal
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState("");
    const [pickId, setPickId] = useState<string>("");
    const [units, setUnits] = useState<number>(1);
    const [notes, setNotes] = useState<string>("");

    const load = async () => {
        if (!myId) return;

        setLoading(true);
        setErr(null);
        setSuccess(null);

        try {
            const [c, internalQueue] = await Promise.all([
                CatalogAPI.list(), // ✅ load ALL categories (includes pharmacy_internal)
                OrdersAPI.listInternalPharmacy(), // internal orders queue
            ]);

            // ✅ show only pharmacy_internal catalog items
            const internalItems = (Array.isArray(c) ? c : []).filter(
                (x) => x?.active && norm(x?.category) === "pharmacy_internal"
            );

            setCatalog(internalItems);

            // keep only my requests
            const mine = (Array.isArray(internalQueue) ? internalQueue : []).filter((o: any) => {
                const reqBy =
                    o?.requested_by ||
                    o?.requestedBy ||
                    o?.created_by?.id ||
                    o?.created_by;
                return String(reqBy || "") === String(myId || "");
            });

            setMyInternal(mine);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load dashboard data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [myId]);

    const filteredCatalog = useMemo(() => {
        const needle = q.trim().toLowerCase();
        if (!needle) return catalog;
        return catalog.filter((it: any) => {
            return (
                String(it.code || "").toLowerCase().includes(needle) ||
                String(it.name || "").toLowerCase().includes(needle)
            );
        });
    }, [catalog, q]);

    const chosen = useMemo(
        () => catalog.find((x: any) => String(x.id) === String(pickId)),
        [catalog, pickId]
    );

    // ✅ prevent requesting beyond stock
    const outOfStock = useMemo(() => {
        if (!chosen) return false;
        const stock = Number(chosen?.quantity ?? 0) || 0;
        const req = Number(units ?? 0) || 0;
        return req > stock;
    }, [chosen, units]);

    // ✅ split active vs archived
    const activeInternal = useMemo(
        () => (myInternal || []).filter((o: any) => !isArchivedInternal(o)),
        [myInternal]
    );

    const archivedInternal = useMemo(
        () => (myInternal || []).filter((o: any) => isArchivedInternal(o)),
        [myInternal]
    );

    const resetModal = () => {
        setOpen(false);
        setPickId("");
        setUnits(1);
        setNotes("");
        setQ("");
    };

    const submit = async () => {
        if (!myId) return;
        if (!pickId) return setErr("Select an item");
        if (!Number.isFinite(units) || units <= 0) return setErr("Units must be at least 1");
        if (outOfStock) return setErr("Not enough stock for this item.");

        setErr(null);
        setSuccess(null);
        setLoading(true);

        try {
            await OrdersAPI.create({
                // ✅ internal requisition
                order_type: "pharmacy_internal",
                status: "Requested",
                created_by: myId,
                requested_by: myId,
                items: [
                    {
                        id: pickId,
                        units: Math.max(1, Number(units) || 1),
                        selling_price: 0, // ✅ not billed
                    },
                ],
                notes: notes.trim() || undefined,
            } as any);

            resetModal();
            setSuccess("Request sent to pharmacy.");
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to submit request");
        } finally {
            setLoading(false);
        }
    };

    const markReceived = async (orderId: string) => {
        if (!myId) return;

        setErr(null);
        setSuccess(null);
        setLoading(true);

        try {
            await OrdersAPI.markInternalReceived(orderId, { user_id: myId } as any);
            setSuccess("Marked as received.");
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to mark received");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <Card>
                <h2 className="text-lg font-semibold">Welcome</h2>
                <p className="text-sm text-gray-500 mt-2">
                    Logged in as{" "}
                    <span className="font-medium text-gray-700">
                        {auth?.user?.username || auth?.user?.email}
                    </span>
                </p>
                <p className="text-sm text-gray-500 mt-1">
                    Permissions enabled:{" "}
                    <span className="font-semibold text-wa-dark">{enabledCount}</span>
                </p>

                <div className="mt-4 flex gap-2">
                    <Button onClick={() => setOpen(true)} disabled={loading}>
                        Request Internal Item
                    </Button>
                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh"}
                    </Button>
                </div>

                {err && <div className="text-sm text-wa-red mt-3">{err}</div>}
                {success && <div className="text-sm text-wa-green mt-3">{success}</div>}
            </Card>

            {/* Active internal requests */}
            <Card>
                <div className="flex items-center justify-between">
                    <div>
                        <div className="text-sm font-semibold">My Internal Pharmacy Requests</div>
                        <div className="text-xs text-gray-500">Active requests • Not charged</div>
                    </div>
                </div>

                <div className="overflow-auto mt-3">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Item</th>
                            <th className="p-2">Units</th>
                            <th className="p-2">Status</th>
                            <th className="p-2">Requested</th>
                            <th className="p-2">Actions</th>
                        </tr>
                        </thead>
                        <tbody>
                        {activeInternal.length === 0 && (
                            <tr>
                                <td colSpan={5} className="p-4 text-center text-gray-500">
                                    No active requests.
                                </td>
                            </tr>
                        )}

                        {activeInternal.map((o: any) => {
                            const it = (o.items || [])[0] || {};
                            return (
                                <tr key={o.id} className="border-t">
                                    <td className="p-2">{it.name || it.code || it.id || "-"}</td>
                                    <td className="p-2">{it.units ?? "-"}</td>
                                    <td className="p-2">{String(o.status || "").toUpperCase()}</td>
                                    <td className="p-2">
                                        {o.created_at ? new Date(o.created_at).toLocaleString() : "-"}
                                    </td>
                                    <td className="p-2">
                                        {norm(o.status) === "ready" ? (
                                            <Button onClick={() => markReceived(o.id)} disabled={loading}>
                                                Mark Received
                                            </Button>
                                        ) : (
                                            <span className="text-xs text-gray-400">—</span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Archived internal requests */}
            <Card>
                <div className="flex items-center justify-between">
                    <div>
                        <div className="text-sm font-semibold">Archived Internal Requests</div>
                        <div className="text-xs text-gray-500">Received / completed / cancelled</div>
                    </div>
                </div>

                <div className="overflow-auto mt-3">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Item</th>
                            <th className="p-2">Units</th>
                            <th className="p-2">Status</th>
                            <th className="p-2">Requested</th>
                        </tr>
                        </thead>
                        <tbody>
                        {archivedInternal.length === 0 && (
                            <tr>
                                <td colSpan={4} className="p-4 text-center text-gray-500">
                                    No archived requests.
                                </td>
                            </tr>
                        )}

                        {archivedInternal.map((o: any) => {
                            const it = (o.items || [])[0] || {};
                            return (
                                <tr key={o.id} className="border-t">
                                    <td className="p-2">{it.name || it.code || it.id || "-"}</td>
                                    <td className="p-2">{it.units ?? "-"}</td>
                                    <td className="p-2">{String(o.status || "").toUpperCase()}</td>
                                    <td className="p-2">
                                        {o.created_at ? new Date(o.created_at).toLocaleString() : "-"}
                                    </td>
                                </tr>
                            );
                        })}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Request modal */}
            <Modal open={open} onClose={resetModal} title="Request Internal Item">
                <div className="space-y-3">
                    <div>
                        <div className="text-xs text-gray-600 mb-1">Search</div>
                        <Input
                            placeholder="Search by code or name..."
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                        />
                    </div>

                    <div>
                        <div className="text-xs text-gray-600 mb-1">Select item</div>
                        <select
                            className="w-full h-10 rounded-xl border px-3 bg-white"
                            value={pickId}
                            onChange={(e) => setPickId(e.target.value)}
                        >
                            <option value="">Select…</option>
                            {filteredCatalog.map((c: any) => {
                                const stock = Number(c.quantity ?? 0) || 0;
                                return (
                                    <option key={c.id} value={c.id} disabled={stock <= 0}>
                                        {c.code} — {c.name} (Stock: {stock})
                                    </option>
                                );
                            })}
                        </select>
                        <div className="text-[11px] text-gray-400 mt-1">
                            Items with stock 0 are disabled.
                        </div>
                    </div>

                    {chosen && (
                        <div className="text-xs text-gray-500 space-y-1">
                            <div>
                                <b>Note:</b> This request is internal and will not be billed. Price shown in
                                catalog is ignored.
                            </div>

                            <div>
                                <b>Stock:</b> {Number(chosen.quantity ?? 0) || 0}
                            </div>

                            {outOfStock && (
                                <div className="text-xs text-wa-red">
                                    Not enough stock for {units} unit(s). Reduce units or restock.
                                </div>
                            )}
                        </div>
                    )}

                    <div>
                        <div className="text-xs text-gray-600 mb-1">Units</div>
                        <Input
                            type="number"
                            min={1}
                            value={String(units)}
                            onChange={(e) => setUnits(Number(e.target.value))}
                        />
                    </div>

                    <div>
                        <div className="text-xs text-gray-600 mb-1">Notes (optional)</div>
                        <textarea
                            className="w-full min-h-[90px] rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="e.g. For ward restock, stationery, cleaning supplies..."
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="ghost" onClick={resetModal} disabled={loading}>
                            Cancel
                        </Button>
                        <Button onClick={submit} disabled={loading || !pickId || outOfStock}>
                            {loading ? "Submitting..." : "Submit Request"}
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
