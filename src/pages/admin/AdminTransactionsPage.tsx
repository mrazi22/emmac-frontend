import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useAuth } from "../../contexts/AuthContext";
import {
    TransactionsAPI,
    type PaymentTransaction,
    type TxStatus,
} from "../../services/transactions.api";

const STATUSES: TxStatus[] = ["Pending", "Success", "Failed", "Cancelled"];

const fmtWhen = (iso?: string) => {
    if (!iso) return "-";
    try {
        return new Date(iso).toLocaleString();
    } catch {
        return iso;
    }
};

const who = (t: PaymentTransaction) => {
    const u = t.performed_by;
    if (!u) return "-";
    return u.username || u.email || [u.first, u.last].filter(Boolean).join(" ") || u.id;
};

export default function AdminTransactionsPage() {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};

    // permissions (optional)
    const canView = auth?.user?.role === "admin" || !!perms["transactions.view"];
    const canUpdate = auth?.user?.role === "admin" || !!perms["transactions.update"];

    const [rows, setRows] = useState<PaymentTransaction[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [q, setQ] = useState("");
    const [filter, setFilter] = useState<TxStatus | "ALL">("ALL");

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const data = await TransactionsAPI.list();
            setRows(data);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load transactions");
            setRows([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (canView) load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    const filtered = useMemo(() => {
        let data = rows;

        if (filter !== "ALL") {
            data = data.filter((t) => (t.status || "") === filter);
        }

        const s = q.trim().toLowerCase();
        if (s) {
            data = data.filter((t) => {
                const invoiceNo = t.invoice?.invoice_no || "";
                const invoiceId = t.invoice?.id || "";
                const method = t.method?.name || "";
                const phone = t.phone || "";
                const mpesa = t.mpesa_code || "";
                const id = t.id || "";
                return (
                    invoiceNo.toLowerCase().includes(s) ||
                    invoiceId.toLowerCase().includes(s) ||
                    method.toLowerCase().includes(s) ||
                    phone.toLowerCase().includes(s) ||
                    mpesa.toLowerCase().includes(s) ||
                    id.toLowerCase().includes(s)
                );
            });
        }

        // newest first
        return [...data].sort((a, b) => ((a.created_at ?? "") < (b.created_at ?? "") ? 1 : -1));
    }, [rows, q, filter]);

    const updateStatus = async (tx: PaymentTransaction, next: TxStatus) => {
        setErr(null);
        try {
            await TransactionsAPI.update(tx.id, { status: next });
            // optimistic update
            setRows((prev) =>
                prev.map((t) => (t.id === tx.id ? { ...t, status: next } : t))
            );
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to update transaction status");
        }
    };

    if (!canView) {
        return (
            <Card>
                <div className="text-sm text-gray-600">You don’t have access to view transactions.</div>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Transactions</div>
                    <div className="text-xs text-gray-500">Monitor and update payment transaction status.</div>
                </div>

                <Button variant="ghost" onClick={load} disabled={loading}>
                    {loading ? "Refreshing..." : "Refresh"}
                </Button>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            <Card>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <Input
                            placeholder="Search invoice/phone/mpesa code..."
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                        />
                        <select
                            className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value as any)}
                        >
                            <option value="ALL">All</option>
                            {STATUSES.map((s) => (
                                <option key={s} value={s}>
                                    {s}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="text-xs text-gray-500">
                        Showing <span className="font-semibold">{filtered.length}</span> / {rows.length}
                    </div>
                </div>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Date</th>
                            <th className="p-2">Invoice</th>
                            <th className="p-2">Method</th>
                            <th className="p-2">Phone</th>
                            <th className="p-2">Amount</th>
                            <th className="p-2">M-Pesa Code</th>
                            <th className="p-2">Status</th>
                            <th className="p-2">Performed by</th>
                            <th className="p-2">Action</th>
                        </tr>
                        </thead>

                        <tbody>
                        {loading && (
                            <tr>
                                <td colSpan={9} className="p-4 text-center text-gray-500">
                                    Loading...
                                </td>
                            </tr>
                        )}

                        {!loading && filtered.length === 0 && (
                            <tr>
                                <td colSpan={9} className="p-4 text-center text-gray-500">
                                    No transactions found.
                                </td>
                            </tr>
                        )}

                        {!loading &&
                            filtered.map((t) => (
                                <tr key={t.id} className="border-t">
                                    <td className="p-2 text-xs text-gray-600">{fmtWhen(t.created_at)}</td>

                                    <td className="p-2">
                                        <div className="font-medium">{t.invoice?.invoice_no || "-"}</div>
                                        <div className="text-[11px] text-gray-500">{t.invoice?.id || ""}</div>
                                    </td>

                                    <td className="p-2">{t.method?.name || "-"}</td>
                                    <td className="p-2">{t.phone || "-"}</td>
                                    <td className="p-2">{t.amount}</td>
                                    <td className="p-2">{t.mpesa_code || "-"}</td>

                                    <td className="p-2">
                      <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs">
                        {t.status}
                      </span>
                                    </td>

                                    <td className="p-2 text-gray-600">{who(t)}</td>

                                    <td className="p-2">
                                        {!canUpdate ? (
                                            <span className="text-xs text-gray-400">No access</span>
                                        ) : (
                                            <select
                                                className="border rounded-xl px-2 py-1 text-sm bg-white"
                                                value={t.status}
                                                onChange={(e) => updateStatus(t, e.target.value as TxStatus)}
                                            >
                                                {STATUSES.map((s) => (
                                                    <option key={s} value={s}>
                                                        {s}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
