import type { Order } from "../../services/orders.api";
import { money } from "../../utils/billingOrders.helpers";

export default function OrderItemsTable({ order }: { order: Order }) {
    const items = order.items || [];

    if (!items.length) {
        return <div className="text-sm text-gray-500">No catalog items attached to this order.</div>;
    }

    return (
        <div className="overflow-auto">
            <table className="min-w-full text-sm">
                <thead className="text-left text-gray-500">
                <tr>
                    <th className="p-2">Item</th>
                    <th className="p-2">Units</th>
                    <th className="p-2">Price</th>
                    <th className="p-2">Total</th>
                </tr>
                </thead>
                <tbody>
                {items.map((it) => {
                    const lineTotal = (Number(it.selling_price) || 0) * (Number(it.units) || 0);
                    return (
                        <tr key={it.id} className="border-t">
                            <td className="p-2">{it.name}</td>
                            <td className="p-2">{it.units}</td>
                            <td className="p-2">{money(it.selling_price)}</td>
                            <td className="p-2 font-medium">{money(lineTotal)}</td>
                        </tr>
                    );
                })}
                </tbody>
            </table>
        </div>
    );
}
