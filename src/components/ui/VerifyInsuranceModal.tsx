// src/pages/app/insurance/components/VerifyInsuranceModal.tsx
import Card from "./Card";
import Button from "./Button";
import Input from "./Input";
import Modal from "./Modal";

import type { EncounterRow, TabKey } from "../../utils/insurance.helpers";
import {
    money,
    getEncounterStatus,
    isClaimedEncounter,
    isApprovedEncounter,
} from "../../utils/insurance.helpers";

type Props = {
    open: boolean;
    onClose: () => void;

    err: string | null;
    activeRow: EncounterRow | null;

    encounterGrandTotal: number;
    encounterOrdersCount: number;
    encounterItems: Array<{
        orderId: string;
        orderType: string;
        status: string;
        itemName: string;
        units: number;
        price: number;
        lineTotal: number;
    }>;

    approvedAmount: number;
    setApprovedAmount: (n: number) => void;

    busy: boolean;
    canVerify: boolean;
    canClaim: boolean;

    onApprove: () => Promise<void>;
    onReject: () => Promise<void>;
    onMarkClaimed: () => Promise<void>;

    tab: TabKey;
};

export default function VerifyInsuranceModal({
                                                 open,
                                                 onClose,
                                                 err,
                                                 activeRow,
                                                 encounterGrandTotal,
                                                 encounterOrdersCount,
                                                 encounterItems,
                                                 approvedAmount,
                                                 setApprovedAmount,
                                                 busy,
                                                 canVerify,
                                                 canClaim,
                                                 onApprove,
                                                 onReject,
                                                 onMarkClaimed,
                                             }: Props) {
    if (!activeRow) {
        return <Modal open={open} title="Verify Insurance" onClose={onClose} />;
    }

    const total = Number(encounterGrandTotal || activeRow.total || 0);
    const rowStatus = getEncounterStatus(activeRow); // ✅ robust
    const claimed = isClaimedEncounter(activeRow);
    const approved = isApprovedEncounter(activeRow);

    // what should be used as “approved” for balance calculations/display in this modal:
    // since you allow editing approvedAmount, use that for both kinds while modal is open
    const approvedForCalc = Math.max(0, Number(approvedAmount || 0));
    const clampedApprovedForCalc = Math.min(approvedForCalc, total);
    const patientBalance = Math.max(0, total - clampedApprovedForCalc);

    const disableApproveReject = busy || !canVerify || claimed;
    const disableAmountInput = busy || !canVerify || claimed;

    return (
        <Modal open={open} title="Verify Insurance" onClose={onClose}>
            <div className="space-y-4">
                {err && <div className="text-sm text-wa-red">{err}</div>}

                {claimed && (
                    <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-blue-700">
                        This encounter is already <b>CLAIMED</b>. Approval/rejection is locked.
                    </div>
                )}

                <Card>
                    <div className="text-sm font-semibold text-gray-800">
                        {activeRow.patientLabel}{" "}
                        <span className="text-xs text-gray-500">({activeRow.patientNo})</span>
                    </div>

                    <div className="text-xs text-gray-500 mt-1">
                        Encounter:{" "}
                        <span className="font-semibold">
                            {activeRow.kind === "ORDER"
                                ? `Order • ${activeRow.order.visit?.visit_number || "-"}`
                                : `Admission • ${activeRow.admission.id}`}
                        </span>
                    </div>

                    <div className="text-xs text-gray-500 mt-1">
                        Status: <span className="font-semibold">{String(rowStatus || "-").toUpperCase()}</span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div className="rounded-xl border bg-gray-50 px-3 py-2">
                            <div className="text-gray-500">Total</div>
                            <div className="font-semibold">{money(total)}</div>
                        </div>

                        <div className="rounded-xl border bg-gray-50 px-3 py-2">
                            <div className="text-gray-500">Approved</div>
                            <div className="font-semibold">{money(clampedApprovedForCalc)}</div>
                        </div>

                        <div className="rounded-xl border bg-gray-50 px-3 py-2">
                            <div className="text-gray-500">Patient Balance</div>
                            <div className="font-semibold">{money(patientBalance)}</div>
                        </div>
                    </div>
                </Card>

                <Card>
                    <div className="text-sm font-semibold text-gray-800">Encounter Orders</div>

                    {encounterOrdersCount === 0 ? (
                        <div className="text-sm text-gray-600 mt-2">
                            No (non-completed) orders found for this visit.
                        </div>
                    ) : (
                        <div className="overflow-auto mt-3">
                            <table className="min-w-full text-sm">
                                <thead className="text-left text-gray-500">
                                <tr>
                                    <th className="p-2">Order Type</th>
                                    <th className="p-2">Item</th>
                                    <th className="p-2">Units</th>
                                    <th className="p-2">Price</th>
                                    <th className="p-2">Line Total</th>
                                </tr>
                                </thead>
                                <tbody>
                                {encounterItems.map((r, idx) => (
                                    <tr key={`${r.orderId}-${idx}`} className="border-t">
                                        <td className="p-2">{r.orderType}</td>
                                        <td className="p-2">{r.itemName}</td>
                                        <td className="p-2">{r.units}</td>
                                        <td className="p-2">{money(r.price)}</td>
                                        <td className="p-2 font-medium">{money(r.lineTotal)}</td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>

                            <div className="mt-3 text-right text-sm">
                                <span className="text-gray-500 mr-2">Grand Total:</span>
                                <span className="font-semibold">{money(total)}</span>
                            </div>
                        </div>
                    )}
                </Card>

                <Card>
                    <div className="text-sm font-semibold text-gray-800">Approve amount</div>
                    <div className="text-xs text-gray-500 mt-1">
                        Enter insurer approved amount. Patient balance is calculated automatically.
                    </div>

                    <div className="mt-3">
                        <div className="text-xs text-gray-600">Approved amount (KES)</div>
                        <Input
                            type="number"
                            min={0}
                            max={total}
                            value={String(approvedAmount)}
                            onChange={(e) => {
                                const n = Number(e.target.value);
                                setApprovedAmount(Number.isFinite(n) ? n : 0);
                            }}
                            disabled={disableAmountInput}
                        />
                        <div className="mt-1 text-[11px] text-gray-500">
                            Max allowed: {money(total)}
                        </div>
                    </div>
                </Card>

                <div className="flex items-center gap-2">
                    <Button onClick={onApprove} disabled={disableApproveReject}>
                        {busy ? "Saving..." : "Approve"}
                    </Button>

                    <Button variant="danger" onClick={onReject} disabled={disableApproveReject}>
                        Reject
                    </Button>

                    {/* ✅ Only show claim action if Approved + not claimed */}
                    {approved && !claimed && (
                        <Button
                            variant="ghost"
                            onClick={onMarkClaimed}
                            disabled={busy || !canClaim}
                        >
                            Mark Claimed
                        </Button>
                    )}
                </div>

                <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-xs text-gray-600">
                    After approval (Orders): create split invoices once. Billing will only collect{" "}
                    <b>PATIENT</b> invoice; SHA invoice is for claim submission.
                </div>
            </div>
        </Modal>
    );
}
