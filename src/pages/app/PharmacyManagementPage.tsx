import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";

import { CatalogAPI } from "../../services/catalog.api";
import { OrdersAPI, type Order } from "../../services/orders.api";
import type {CatalogItem, UpdateCatalogReq} from "../../types/catalog";
import { useAuth } from "../../contexts/AuthContext";

/* =========================
   TYPES & HELPERS
========================= */

type ViewMode = "inventory" | "queue";
type QueueMode = "patient" | "internal";
type PatientQueueTab = "active" | "archived";

const money = (n: any) => `KES ${Number(n || 0).toLocaleString()}`;

const who = (u?: any) =>
    u?.username || u?.email || [u?.first, u?.last].filter(Boolean).join(" ") || "-";

const isInternalOrder = (o: any) =>
    String(o?.order_type || "").toLowerCase() === "pharmacy_internal" ||
    !!o?.is_internal;

const calcOrderTotal = (o: any) => {
    const items = Array.isArray(o?.items) ? o.items : [];
    return items.reduce((sum: number, it: any) => {
        const units = Math.max(1, Number(it.units || 1) || 1);
        const price = Number(it.selling_price ?? it.unit_price ?? 0) || 0;
        return sum + units * price;
    }, 0);
};

const getFormLabel = (it: CatalogItem) => {
    const dt: any = (it as any).drug_type;
    const form = String(dt?.form || "").trim();
    if (form) return form;
    if (it.category === "pharmacy_supply") return "supply";
    return "drug";
};

/* =========================
   COMPONENT
========================= */

export default function PharmacyPage() {
    const { auth } = useAuth();

    /* ---------- view ---------- */
    const [view, setView] = useState<ViewMode>("inventory");
    const [queueMode, setQueueMode] = useState<QueueMode>("patient");
    const [patientTab, setPatientTab] = useState<PatientQueueTab>("active");

    /* ---------- common ---------- */
    const [err, setErr] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    /* ---------- inventory ---------- */
    const [items, setItems] = useState<CatalogItem[]>([]);
    const [loading, setLoading] = useState(false);

    const [q, setQ] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [onlyActive, setOnlyActive] = useState(true);

    const [, setStockOpen] = useState(false);
    const [, setStockMode] = useState<"increase" | "decrease">("increase");
    const [, setStockItem] = useState<CatalogItem | null>(null);
    const [, setStockAmount] = useState("");

    const [, setEditOpen] = useState(false);
    const [, setEditingItem] = useState<CatalogItem | null>(null);
    const [, setEditPatch] =
        useState<Partial<UpdateCatalogReq & { drug_type?: any }>>({});



    /* ---------- queue ---------- */
    const [queue, setQueue] = useState<Order[]>([]);
    const [queueLoading, setQueueLoading] = useState(false);

    const [queueStatuses, setQueueStatuses] = useState(
        "Submitted,InBilling,Paid,Completed"
    );
    const queueStatusList = useMemo(
        () => queueStatuses.split(",").map((s) => s.trim()).filter(Boolean),
        [queueStatuses]
    );

    const [internalStatuses, setInternalStatuses] = useState("Requested,Ready");
    const internalStatusList = useMemo(
        () => internalStatuses.split(",").map((s) => s.trim()).filter(Boolean),
        [internalStatuses]
    );

    const [orderOpen, setOrderOpen] = useState(false);
    const [activeOrder, setActiveOrder] = useState<Order | null>(null);

    const openStock = (it: CatalogItem, mode: "increase" | "decrease") => {
        setErr(null);
        setSuccess(null);

        setStockItem(it);
        setStockMode(mode);
        setStockAmount("");
        setStockOpen(true);
    };

    const openEdit = (it: CatalogItem) => {
        setErr(null);
        setSuccess(null);

        setEditingItem(it);

        const dt: any = (it as any).drug_type || {};

        setEditPatch({
            code: it.code,
            name: it.name,
            category: it.category as any,
            unit_price: Number(it.unit_price || 0) as any,
            active: !!it.active as any,
            drug_type: Object.keys(dt).length ? dt : { form: getFormLabel(it) },
        });

        setEditOpen(true);
    };

    const disableItem = async (it: CatalogItem) => {
        const ok = window.confirm(`Disable ${it.code} — ${it.name}?`);
        if (!ok) return;

        setBusyId(it.id);
        setErr(null);
        setSuccess(null);

        try {
            const updated = await CatalogAPI.update(it.id, {
                active: false,
            } as any);

            setItems((prev) =>
                prev.map((x) => (x.id === updated.id ? updated : x))
            );

            setSuccess(`Disabled: ${updated.code}`);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to disable item");
        } finally {
            setBusyId(null);
        }
    };





    /* =========================
       LOADERS
    ========================= */

    const loadInventory = async () => {
        setErr(null);
        setLoading(true);
        try {
            const data = await CatalogAPI.listPharmacy();
            setItems(Array.isArray(data) ? data : []);
        } catch {
            setErr("Failed to load pharmacy inventory");
        } finally {
            setLoading(false);
        }
    };

    const loadQueue = async () => {
        setErr(null);
        setQueueLoading(true);

        try {
            let data: Order[] = [];

            if (queueMode === "internal") {
                // 🔒 UNCHANGED
                data = await OrdersAPI.listPharmacyInternalQueue({
                    statuses: internalStatusList,
                });
            } else {
                // ✅ NEW: archived flag
                data = await OrdersAPI.listPharmacyQueue({
                    statuses: queueStatusList,
                    archived: patientTab === "archived",
                });
            }

            const arr = Array.isArray(data) ? data : [];

            const normalized =
                queueMode === "internal"
                    ? arr.filter(isInternalOrder)
                    : arr.filter(
                        (o) =>
                            String(o?.order_type || "").toLowerCase() === "pharmacy"
                    );

            setQueue(normalized);
        } catch {
            setErr("Failed to load pharmacy queue");
            setQueue([]);
        } finally {
            setQueueLoading(false);
        }
    };

    useEffect(() => {
        loadInventory();
        loadQueue();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        loadQueue();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [queueMode]);

    useEffect(() => {
        if (queueMode === "patient") loadQueue();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [patientTab, queueStatuses]);

    useEffect(() => {
        if (queueMode === "internal") loadQueue();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [internalStatuses]);

    /* =========================
       QUEUE ACTIONS
    ========================= */

    const openOrder = (o: Order) => {
        setActiveOrder(o);
        setOrderOpen(true);
    };

    const markInternalReceived = async (o: Order) => {
        setErr(null);
        setSuccess(null);
        setBusyId(o.id);

        try {
            const userId = auth?.user?.id;
            if (!userId) throw new Error("User not authenticated");

            await OrdersAPI.markInternalReceived(o.id, { user_id: userId });

            setSuccess(`Issued internal items: ${o.id}`);
            await loadQueue();
            await loadInventory(); // ✅ refresh stock display
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to mark internal received");
        } finally {
            setBusyId(null);
        }
    };


    const dispense = async (o: Order) => {
        setErr(null);
        setSuccess(null);
        setBusyId(o.id);

        try {
            const userId = auth?.user?.id;
            if (!userId) throw new Error("User not authenticated");

            await OrdersAPI.dispenseComplete(o.id, { user_id: userId });

            setSuccess(`Dispensed and archived: ${o.id}`);
            await loadQueue();
            await loadInventory(); // ✅ refresh stock display
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to complete dispensing");
        } finally {
            setBusyId(null);
        }
    };

    const markInternalReady = async (o: Order) => {
        setErr(null);
        setSuccess(null);
        setBusyId(o.id);

        try {
            await OrdersAPI.markInternalReady(o.id);
            setSuccess(`Marked READY: ${o.id}`);
            await loadQueue();
        } catch (e: any) {
            setErr(
                e?.response?.data?.message ||
                "Failed to mark internal requisition READY"
            );
        } finally {
            setBusyId(null);
        }
    };


    /* =========================
       INVENTORY MEMOS
    ========================= */

    const types = useMemo(() => {
        const s = new Set<string>();
        items.forEach((it) => s.add(getFormLabel(it)));
        return Array.from(s).sort();
    }, [items]);

    const invRows = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return items
            .filter((it) => (onlyActive ? !!it.active : true))
            .filter((it) =>
                needle
                    ? String(it.code).toLowerCase().includes(needle) ||
                    String(it.name).toLowerCase().includes(needle)
                    : true
            )
            .filter((it) =>
                typeFilter === "all" ? true : getFormLabel(it) === typeFilter
            )
            .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    }, [items, q, typeFilter, onlyActive]);

    /* =========================
       RENDER
    ========================= */

    return (
        <div className="space-y-6">
            {/* header */}
            <div className="flex items-center justify-between gap-3">
                <div>
                    <div className="text-xl font-semibold">Pharmacy</div>
                    <div className="text-xs text-gray-500">
                        Inventory + dispensing + internal requisitions
                    </div>
                </div>

                <div className="flex gap-2">
                    <Button variant="ghost" onClick={loadInventory}>
                        Refresh Inventory
                    </Button>
                    <Button variant="ghost" onClick={loadQueue}>
                        Refresh Queue
                    </Button>
                </div>
            </div>

            {err && <div className="text-sm text-red-600">{err}</div>}
            {success && <div className="text-sm text-green-600">{success}</div>}

            {/* tabs */}
            <div className="flex gap-2">
                <Button
                    variant={view === "inventory" ? "primary" : "ghost"}
                    onClick={() => setView("inventory")}
                >
                    Inventory
                </Button>
                <Button
                    variant={view === "queue" ? "primary" : "ghost"}
                    onClick={() => setView("queue")}
                >
                    Queue
                </Button>
            </div>

            {/* =========================
         QUEUE VIEW
      ========================= */}

            {view === "queue" && (
                <Card>
                    <div className="flex flex-wrap items-end gap-3">
                        <div className="flex-1">
                            <div className="text-lg font-semibold">
                                {queueMode === "internal"
                                    ? "Internal Requisitions"
                                    : "Dispensing Queue"}
                            </div>
                        </div>

                        <div className="flex gap-2">
                            <Button
                                variant={queueMode === "patient" ? "primary" : "ghost"}
                                onClick={() => setQueueMode("patient")}
                            >
                                Patient Queue
                            </Button>
                            <Button
                                variant={queueMode === "internal" ? "primary" : "ghost"}
                                onClick={() => setQueueMode("internal")}
                            >
                                Internal
                            </Button>
                        </div>

                        <div className="w-full md:w-[340px]">
                            <Input
                                value={
                                    queueMode === "internal"
                                        ? internalStatuses
                                        : queueStatuses
                                }
                                onChange={(e) =>
                                    queueMode === "internal"
                                        ? setInternalStatuses(e.target.value)
                                        : setQueueStatuses(e.target.value)
                                }
                            />
                        </div>
                    </div>

                    {/* Patient sub-tabs */}
                    {queueMode === "patient" && (
                        <div className="flex gap-2 mt-3">
                            <Button
                                variant={patientTab === "active" ? "primary" : "ghost"}
                                onClick={() => setPatientTab("active")}
                            >
                                Active
                            </Button>
                            <Button
                                variant={patientTab === "archived" ? "primary" : "ghost"}
                                onClick={() => setPatientTab("archived")}
                            >
                                Archived (Audit)
                            </Button>
                        </div>
                    )}

                    <div className="overflow-auto mt-4">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-gray-500">
                            <tr>
                                <th className="p-2">Patient / Requester</th>
                                <th className="p-2">Order</th>
                                <th className="p-2">Billing</th>
                                <th className="p-2">Insurance</th>
                                <th className="p-2">Actions</th>
                            </tr>
                            </thead>

                            <tbody>
                            {queueLoading && (
                                <tr>
                                    <td colSpan={5} className="p-4 text-center">
                                        Loading…
                                    </td>
                                </tr>
                            )}

                            {!queueLoading &&
                                queue.map((o) => {
                                    const internal = queueMode === "internal" || isInternalOrder(o);

                                    const canDispense =
                                        !internal &&
                                        !o.is_archived &&
                                        ["paid", "completed"].includes(
                                            String(o.status).toLowerCase()
                                        );

                                    return (
                                        <tr key={o.id} className="border-t">
                                            <td className="p-2">
                                                {internal
                                                    ? who(
                                                        (o as any).requested_by_user || o.created_by
                                                    )
                                                    : `${o.visit?.patient?.first ?? ""} ${
                                                        o.visit?.patient?.last ?? ""
                                                    }`}
                                            </td>

                                            <td className="p-2">
                                                <div className="font-medium">
                                                    {o.id.slice(0, 8)}…
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    Items: {(o.items || []).length}
                                                </div>
                                            </td>

                                            <td className="p-2">{o.status}</td>

                                            <td className="p-2">
                                                {internal ? (
                                                    <span className="text-xs text-gray-500">
                              NO CHARGE
                            </span>
                                                ) : o.insurance?.required ? (
                                                    <span className="text-xs">
                              {String(o.insurance.status).toUpperCase()}
                            </span>
                                                ) : (
                                                    <span className="text-xs">CASH / MPESA</span>
                                                )}
                                            </td>

                                            <td className="p-2 flex gap-2 flex-wrap">
                                                <Button variant="ghost" onClick={() => openOrder(o)}>
                                                    View
                                                </Button>

                                                {/* ================= INTERNAL QUEUE ================= */}
                                                {internal && (
                                                    <>
                                                        {String(o.status || "").toLowerCase() === "requested" && (
                                                            <Button
                                                                onClick={() => markInternalReady(o)}
                                                                disabled={busyId === o.id}
                                                            >
                                                                {busyId === o.id ? "Processing..." : "Mark Ready (Dispatch)"}
                                                            </Button>
                                                        )}

                                                        {String(o.status || "").toLowerCase() === "ready" && (
                                                            <Button
                                                                onClick={() => markInternalReceived(o)}
                                                                disabled={busyId === o.id}
                                                            >
                                                                {busyId === o.id ? "Processing..." : "Mark Received (Issue Stock)"}
                                                            </Button>
                                                        )}

                                                    </>
                                                )}

                                                {/* ================= PATIENT QUEUE ================= */}
                                                {!internal && canDispense && (
                                                    <Button
                                                        onClick={() => dispense(o)}
                                                        disabled={busyId === o.id}
                                                    >
                                                        {busyId === o.id ? "Processing…" : "Dispense Complete"}
                                                    </Button>
                                                )}

                                                {!internal && !canDispense && !o.is_archived && (
                                                    <span className="text-[11px] text-gray-500">
      Waiting for billing to be Paid / Completed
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
            )}

            {/* =========================
         INVENTORY VIEW (UNCHANGED)
      ========================= */}

            {view === "inventory" && (
                <Card>
                    <div className="flex flex-col md:flex-row md:items-end gap-3">
                        <div className="flex-1">
                            <div className="text-xs text-gray-600 mb-1">Search</div>
                            <Input
                                placeholder="Search by name or code..."
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                            />
                        </div>

                        <div className="w-full md:w-[220px]">
                            <div className="text-xs text-gray-600 mb-1">Type</div>
                            <select
                                className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm bg-white"
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value)}
                            >
                                <option value="all">All</option>
                                {types.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-2 pb-2">
                            <input
                                type="checkbox"
                                checked={onlyActive}
                                onChange={(e) => setOnlyActive(e.target.checked)}
                            />
                            <span className="text-sm text-gray-700">Only active</span>
                        </div>
                    </div>

                    <div className="overflow-auto mt-4">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-gray-500">
                            <tr>
                                <th className="p-2">Code</th>
                                <th className="p-2">Name</th>
                                <th className="p-2">Type</th>
                                <th className="p-2">Category</th>
                                <th className="p-2">Price</th>
                                <th className="p-2">Qty</th>
                                <th className="p-2">Active</th>
                                <th className="p-2">Actions</th>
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

                            {!loading && invRows.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="p-4 text-center text-gray-500">
                                        No items found.
                                    </td>
                                </tr>
                            )}

                            {!loading &&
                                invRows.map((it) => {
                                    const qty = (it as any).quantity;

                                    return (
                                        <tr key={it.id} className="border-t">
                                            <td className="p-2 font-medium">{it.code}</td>
                                            <td className="p-2">{it.name}</td>
                                            <td className="p-2">{getFormLabel(it)}</td>
                                            <td className="p-2">{it.category}</td>
                                            <td className="p-2">{money(it.unit_price)}</td>
                                            <td className="p-2">{qty ?? "—"}</td>
                                            <td className="p-2">{it.active ? "Yes" : "No"}</td>

                                            <td className="p-2">
                                                <div className="flex items-center gap-2">
                                                    <Button
                                                        variant="secondary"
                                                        onClick={() => openStock(it, "increase")}
                                                        disabled={busyId === it.id}
                                                    >
                                                        + Stock
                                                    </Button>

                                                    <Button
                                                        variant="secondary"
                                                        onClick={() => openStock(it, "decrease")}
                                                        disabled={busyId === it.id}
                                                    >
                                                        - Stock
                                                    </Button>

                                                    <Button
                                                        variant="ghost"
                                                        onClick={() => openEdit(it)}
                                                        disabled={busyId === it.id}
                                                    >
                                                        Edit
                                                    </Button>

                                                    <Button
                                                        variant="danger"
                                                        onClick={() => disableItem(it)}
                                                        disabled={busyId === it.id || !it.active}
                                                    >
                                                        Disable
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}


            {/* =========================
         ORDER MODAL
      ========================= */}

            <Modal
                open={orderOpen}
                onClose={() => setOrderOpen(false)}
                title="Order Details"
            >
                {!activeOrder ? null : (
                    <div className="space-y-3">
                        <div className="font-semibold">{activeOrder.id}</div>

                        <ul className="list-disc ml-5 text-sm">
                            {activeOrder.items.map((it: any) => (
                                <li key={it.id}>
                                    {it.name} × {it.units}
                                </li>
                            ))}
                        </ul>

                        <div className="text-sm">
                            <b>Total:</b>{" "}
                            {isInternalOrder(activeOrder)
                                ? "NO CHARGE"
                                : money(calcOrderTotal(activeOrder))}
                        </div>

                        <div className="flex justify-end">
                            <Button variant="ghost" onClick={() => setOrderOpen(false)}>
                                Close
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
