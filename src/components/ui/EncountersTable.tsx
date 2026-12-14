// src/pages/app/insurance/components/EncountersTable.tsx

import Card from "./Card";
import Button from "./Button";
import type { EncounterRow } from "../../utils/insurance.helpers";
import {
    badgeTone,
    money,
    type TabKey,
    getEncounterStatus,
    isClaimedEncounter,
    isApprovedEncounter,
} from "../../utils/insurance.helpers";

type Props = {
    tab: TabKey;
    loading: boolean;
    busy: boolean;
    canVerify: boolean;
    canClaim: boolean;

    rows: EncounterRow[];

    onReview: (row: EncounterRow) => void;
    onCreateSplitInvoices: (orderId: string) => void;
    onMarkClaimed: (row: EncounterRow) => void;
};

export default function EncountersTable({
                                            tab,
                                            loading,
                                            busy,
                                            canVerify,
                                            canClaim,
                                            rows,
                                            onReview,
                                            onCreateSplitInvoices,
                                            onMarkClaimed,
                                        }: Props) {
    return (
        <Card>
            <div className="overflow-auto">
                <table className="min-w-full text-sm">
                    <thead className="text-left text-gray-500">
                    <tr>
                        <th className="p-2">Patient</th>
                        <th className="p-2">Encounter</th>
                        <th className="p-2">Amounts</th>
                        <th className="p-2">Status</th>
                        <th className="p-2">Action</th>
                    </tr>
                    </thead>

                    <tbody>
                    {loading && (
                        <tr>
                            <td colSpan={5} className="p-4 text-center text-gray-500">
                                Loading...
                            </td>
                        </tr>
                    )}

                    {!loading && rows.length === 0 && (
                        <tr>
                            <td colSpan={5} className="p-4 text-center text-gray-500">
                                No records.
                            </td>
                        </tr>
                    )}

                    {!loading &&
                        rows.map((r) => {
                            // ✅ bulletproof status (don’t trust only r.status)
                            const status = getEncounterStatus(r);
                            const claimed = isClaimedEncounter(r);
                            const approved = isApprovedEncounter(r);

                            const b = badgeTone(status);

                            const encounterLabel =
                                r.kind === "ORDER"
                                    ? `Order • ${r.order.visit?.visit_number || "-"}`
                                    : `Admission • ${r.admission.id.slice(0, 8)}...`;

                            // ✅ action guards
                            const disableReview = busy || !canVerify || claimed;
                            const disableView = busy; // viewing is always ok
                            const disableClaim = busy || !canClaim || claimed || !approved;

                            // For ORDER split invoices:
                            // - can create only if not claimed
                            // - and not already created
                            const disableSplit = busy || claimed || r.hasSplitInvoices;

                            return (
                                <tr
                                    key={`${r.kind}-${r.id}`}
                                    className={`border-t ${claimed ? "opacity-60" : ""}`}
                                    title={claimed ? "This encounter is CLAIMED and is locked." : ""}
                                >
                                    <td className="p-2">
                                        <div className="font-medium text-gray-800">
                                            {r.patientLabel}{" "}
                                            <span className="text-xs text-gray-500">({r.patientNo})</span>
                                        </div>
                                        {claimed && (
                                            <div className="mt-1 text-[11px] text-blue-700">
                                                Locked (CLAIMED)
                                            </div>
                                        )}
                                    </td>

                                    <td className="p-2">{encounterLabel}</td>

                                    <td className="p-2">
                                        <div className="text-xs text-gray-600">Total: {money(r.total)}</div>
                                        <div className="text-xs text-gray-600">
                                            Approved: {money(r.approved)}
                                        </div>
                                        <div className="text-xs text-gray-600">
                                            Balance: {money(r.balance)}
                                        </div>
                                    </td>

                                    <td className="p-2">
                                        <span className={`${b.base} ${b.cls}`}>{b.label}</span>
                                    </td>

                                    <td className="p-2">
                                        {tab === "PENDING" ? (
                                            <Button
                                                onClick={() => onReview(r)}
                                                disabled={disableReview}
                                            >
                                                Review
                                            </Button>
                                        ) : tab === "APPROVED" ? (
                                            <div className="flex items-center gap-2">
                                                {r.kind === "ORDER" ? (
                                                    <Button
                                                        onClick={() => onCreateSplitInvoices(r.id)}
                                                        disabled={disableSplit}
                                                    >
                                                        {r.hasSplitInvoices
                                                            ? "Split invoices created"
                                                            : claimed
                                                                ? "Locked (Claimed)"
                                                                : "Create Split Invoices"}
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        onClick={() => onMarkClaimed(r)}
                                                        disabled={disableClaim}
                                                    >
                                                        {claimed ? "Locked (Claimed)" : "Mark Claimed"}
                                                    </Button>
                                                )}

                                                <Button
                                                    variant="ghost"
                                                    onClick={() => onReview(r)}
                                                    disabled={disableView}
                                                >
                                                    View Orders
                                                </Button>
                                            </div>
                                        ) : (
                                            <Button
                                                variant="ghost"
                                                onClick={() => onReview(r)}
                                                disabled={disableView}
                                            >
                                                View
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </Card>
    );
}
