import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";

import { OrdersAPI, type LabQueueRow, type LabOrderStatus } from "../../services/orders.api";

type ViewMode = "dashboard" | "labtech";

type Attachment = { id: string; name: string; url: string; uploaded_at: string };

export default function LabPage() {
    const [view, setView] = useState<ViewMode>("dashboard");

    const [rows, setRows] = useState<LabQueueRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    // result modal
    const [resultOpen, setResultOpen] = useState(false);
    const [active, setActive] = useState<LabQueueRow | null>(null);
    const [resultJson, setResultJson] = useState("");
    const [interpretation, setInterpretation] = useState("");
    const [uploading, setUploading] = useState(false);

    const load = async () => {
        setLoading(true);
        setErr(null);
        try {
            const data = await OrdersAPI.listLabQueue({
                statuses: ["ordered", "collected", "processing", "completed"],
            });
            setRows(Array.isArray(data) ? data : []);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load lab queue");
            setRows([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const onlyActive = useMemo(() => {
        return rows.filter((r) => ["ordered", "collected", "processing"].includes(String(r.lab_status)));
    }, [rows]);

    const updateStatus = async (
        orderId: string,
        labOrderId: string,
        status: LabOrderStatus
    ) => {
        setErr(null);
        try {
            await OrdersAPI.updateLabOrderStatus(orderId, labOrderId, status);
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to update lab status");
        }
    };

    const openResultModal = (r: LabQueueRow) => {
        setActive(r);
        setResultJson(JSON.stringify(r.result || {}, null, 2));
        setInterpretation(r.result?.interpretation || "");
        setResultOpen(true);
    };

    const saveResult = async () => {
        if (!active) return;

        setErr(null);

        try {
            await OrdersAPI.updateLabOrderResult(active.order_id, active.lab_order_id, {
                result: {
                    text: resultJson.trim(),   // ✅ plain text
                    interpretation,
                },
            });

            setResultOpen(false);
            setActive(null);
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to save result");
        }
    };



    // NOTE: still mocked unless you have real upload service
    const uploadPdf = async (file: File) => {
        if (!active) return;
        setUploading(true);
        try {
            const newAtt: Attachment = {
                id: crypto.randomUUID(),
                name: file.name,
                url: URL.createObjectURL(file),
                uploaded_at: new Date().toISOString(),
            };

            const current = Array.isArray(active.attachments) ? active.attachments : [];
            await OrdersAPI.updateLabOrderResult(active.order_id, active.lab_order_id, {
                attachments: [...current, newAtt],
            });

            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to attach PDF");
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* header */}
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Laboratory</div>
                    <div className="text-xs text-gray-500">Queue view (DB-filtered).</div>
                </div>

                <div className="flex gap-2">
                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh"}
                    </Button>

                    <Button
                        variant={view === "dashboard" ? "primary" : "ghost"}
                        onClick={() => setView("dashboard")}
                    >
                        Dashboard
                    </Button>

                    <Button
                        variant={view === "labtech" ? "primary" : "ghost"}
                        onClick={() => setView("labtech")}
                    >
                        Lab Tech
                    </Button>
                </div>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}

            {/* dashboard */}
            {view === "dashboard" && (
                <Card>
                    <div className="text-lg font-semibold mb-3">Lab Overview</div>

                    <div className="overflow-auto">
                        <table className="min-w-full text-sm">
                            <thead className="text-gray-500 text-left">
                            <tr>
                                <th className="p-2">Patient</th>
                                <th className="p-2">Test</th>
                                <th className="p-2">Status</th>
                                <th className="p-2">Ordered</th>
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
                                        No lab queue items.
                                    </td>
                                </tr>
                            )}

                            {!loading &&
                                rows.map((r) => (
                                    <tr key={`${r.order_id}:${r.lab_order_id}`} className="border-t">
                                        <td className="p-2">{r.patient_name || r.patient_no || r.visit_id || "-"}</td>
                                        <td className="p-2">{r.test_name || r.test_code || "-"}</td>
                                        <td className="p-2">{r.lab_status}</td>
                                        <td className="p-2">
                                            {r.ordered_at ? new Date(r.ordered_at).toLocaleString() : "-"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {/* lab tech */}
            {view === "labtech" && (
                <Card>
                    <div className="text-lg font-semibold mb-3">Lab Work Queue</div>

                    {loading && <div className="text-sm text-gray-500">Loading…</div>}

                    {!loading && onlyActive.length === 0 && (
                        <div className="text-sm text-gray-500">No pending lab work.</div>
                    )}

                    <div className="space-y-3">
                        {onlyActive.map((r) => (
                            <div key={`${r.order_id}:${r.lab_order_id}`} className="border rounded-xl p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="font-medium">{r.test_name || r.test_code}</div>
                                        <div className="text-xs text-gray-500">
                                            {r.patient_name || r.patient_no || r.visit_id || "-"} • {String(r.priority || "routine").toUpperCase()}
                                        </div>
                                    </div>
                                    <div className="text-xs text-gray-600">{String(r.lab_status).toUpperCase()}</div>
                                </div>

                                <div className="flex gap-2 flex-wrap">
                                    {r.lab_status === "ordered" && (
                                        <Button onClick={() => updateStatus(r.order_id, r.lab_order_id, "collected")}>
                                            Mark Collected
                                        </Button>
                                    )}
                                    {r.lab_status === "collected" && (
                                        <Button onClick={() => updateStatus(r.order_id, r.lab_order_id, "processing")}>
                                            Processing
                                        </Button>
                                    )}
                                    {r.lab_status === "processing" && (
                                        <>
                                            <Button onClick={() => updateStatus(r.order_id, r.lab_order_id, "completed")}>
                                                Complete
                                            </Button>
                                            <Button variant="ghost" onClick={() => openResultModal(r)}>
                                                Enter Result
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* result modal */}
            <Modal open={resultOpen} onClose={() => setResultOpen(false)} title="Lab Result">
                {!active ? null : (
                    <div className="space-y-3">
                        <div className="text-sm font-medium">{active.test_name || active.test_code}</div>
                        <div className="text-xs text-gray-500">
                            {active.patient_name || active.patient_no || active.visit_id || "-"}
                        </div>

                        <div>
                            <div className="text-xs text-gray-600 mb-1">Result (JSON)</div>
                            <textarea
                                className="w-full min-h-[120px] border rounded p-2 text-sm"
                                value={resultJson}
                                onChange={(e) => setResultJson(e.target.value)}
                            />
                        </div>

                        <div>
                            <div className="text-xs text-gray-600 mb-1">Interpretation</div>
                            <Input value={interpretation} onChange={(e) => setInterpretation(e.target.value)} />
                        </div>

                        <div>
                            <div className="text-xs text-gray-600 mb-1">Attach PDF</div>
                            <input
                                type="file"
                                accept="application/pdf"
                                disabled={uploading}
                                onChange={(e) => e.target.files && uploadPdf(e.target.files[0])}
                            />
                            {uploading && <div className="text-xs text-gray-500 mt-1">Uploading…</div>}
                        </div>

                        {Array.isArray(active.attachments) && active.attachments.length > 0 && (
                            <div className="space-y-1">
                                {(active.attachments as any[]).map((a: any, idx: number) => (
                                    <div key={a?.id || idx} className="text-sm">
                                        📄{" "}
                                        <a href={a.url} target="_blank" rel="noreferrer" className="underline">
                                            {a.name || "Attachment"}
                                        </a>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="ghost" onClick={() => setResultOpen(false)}>
                                Close
                            </Button>
                            <Button onClick={saveResult}>Save</Button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
