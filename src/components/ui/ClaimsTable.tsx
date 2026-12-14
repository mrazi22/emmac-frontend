// src/pages/app/insurance/components/ClaimsTable.tsx

import Card from "./Card";
import Button from "./Button";
import type { Invoice } from "../../services/invoices.api";
import { badgeTone, money } from "../../utils/insurance.helpers";

export default function ClaimsTable({
                                        loading,
                                        busy,
                                        invoices,
                                        onSubmitClaim,
                                    }: {
    loading: boolean;
    busy: boolean;
    invoices: Invoice[];
    onSubmitClaim: (inv: Invoice) => void;
}) {
    return (
        <Card>
            <div className="overflow-auto">
                <table className="min-w-full text-sm">
                    <thead className="text-left text-gray-500">
                    <tr>
                        <th className="p-2">Invoice</th>
                        <th className="p-2">Encounter</th>
                        <th className="p-2">Amount</th>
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

                    {!loading && invoices.length === 0 && (
                        <tr>
                            <td colSpan={5} className="p-4 text-center text-gray-500">
                                No SHA invoices found.
                            </td>
                        </tr>
                    )}

                    {!loading &&
                        invoices.map((inv) => {
                            const st = String(inv.status || "").toLowerCase();
                            const b = badgeTone(st);

                            return (
                                <tr key={inv.id} className="border-t">
                                    <td className="p-2">
                                        <div className="font-medium">{inv.invoice_no}</div>
                                        <div className="text-xs text-gray-500">Payer: SHA</div>
                                    </td>

                                    <td className="p-2">
                                        <div className="text-sm text-gray-700">
                                            Order •{" "}
                                            {inv.order?.visit?.visit_number || inv.order?.id || "-"}
                                        </div>
                                        <div className="text-xs text-gray-500">Order ID: {inv.order?.id}</div>
                                    </td>

                                    <td className="p-2">{money(inv.total_amount)}</td>

                                    <td className="p-2">
                                        <span className={`${b.base} ${b.cls}`}>{b.label}</span>
                                    </td>

                                    <td className="p-2">
                                        <Button
                                            onClick={() => onSubmitClaim(inv)}
                                            disabled={busy || st === "submitted" || st === "claimed"}
                                        >
                                            {st === "submitted" || st === "claimed"
                                                ? "Submitted"
                                                : "Submit Claim"}
                                        </Button>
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
