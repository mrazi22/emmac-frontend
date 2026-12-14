// src/components/ui/BillingOrdersTable.tsx
import Button from "../../components/ui/Button";
import InsuranceBadge from "./InsuranceBadge";

// ✅ use the shared type (single source of truth)
import type { BillingEncounter } from "../../types/billingEncounter";

const money = (n: any) => `KES ${Number(n || 0).toLocaleString()}`;

export default function BillingOrdersTable({
                                               title,
                                               encounters,
                                               onOpen,
                                               showInsurance = false,
                                           }: {
    title: string;
    encounters: BillingEncounter[];
    onOpen: (e: BillingEncounter) => void;
    showInsurance?: boolean;
}) {
    return (
        <div className="overflow-auto">
            <div className="text-sm font-semibold text-gray-800 mb-2">{title}</div>

            <table className="min-w-full text-sm">
                <thead className="text-left text-gray-500">
                <tr>
                    <th className="p-2">Visit</th>
                    <th className="p-2">Patient</th>
                    {showInsurance && <th className="p-2">Insurance</th>}
                    <th className="p-2">Orders</th>
                    <th className="p-2">Items</th>
                    <th className="p-2">Total</th>
                    <th className="p-2">Patient Payable</th>
                    {showInsurance && <th className="p-2">SHA Amount</th>}
                    <th className="p-2">Action</th>
                </tr>
                </thead>

                <tbody>
                {encounters.map((e) => (
                    <tr key={e.visitId} className="border-t">
                        <td className="p-2">{e.visitNumber}</td>

                        <td className="p-2">
                            {e.patientNo ? `${e.patientNo} — ` : ""}
                            {e.patientName}
                        </td>

                        {showInsurance && (
                            <td className="p-2">
                                <InsuranceBadge
                                    insurance={{
                                        required: e.insurance.required,
                                        status: e.insurance.status,
                                        provider: e.insurance.provider,
                                        category: e.insurance.category,
                                    }}
                                />
                            </td>
                        )}

                        <td className="p-2">{e.ordersCount}</td>
                        <td className="p-2">{e.itemsCount}</td>

                        <td className="p-2">{money(e.total)}</td>
                        <td className="p-2">{money(e.patientPayable)}</td>

                        {showInsurance && <td className="p-2">{money((e as any).shaAmount)}</td>}

                        <td className="p-2">
                            <Button onClick={() => onOpen(e)}>Open</Button>
                        </td>
                    </tr>
                ))}
                </tbody>
            </table>

            {encounters.length === 0 && (
                <div className="p-4 text-center text-sm text-gray-500">
                    No encounters found.
                </div>
            )}
        </div>
    );
}
