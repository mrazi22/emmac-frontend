// src/pages/app/insurance/hooks/useEncounterDetails.ts

import { useMemo } from "react";
import type { Order } from "../services/orders.api";
import { calcOrderTotal, type EncounterRow } from "../utils/insurance.helpers";

export function useEncounterDetails(activeRow: EncounterRow | null, ordersByVisit: Map<string, Order[]>) {
    const encounterOrders = useMemo(() => {
        if (!activeRow?.visitId) return [];
        return ordersByVisit.get(activeRow.visitId) || [];
    }, [activeRow?.visitId, ordersByVisit]);

    const encounterItems = useMemo(() => {
        const rows: Array<{
            orderId: string;
            orderType: string;
            status: string;
            itemName: string;
            units: number;
            price: number;
            lineTotal: number;
        }> = [];

        for (const o of encounterOrders as any[]) {
            for (const it of (o.items || []) as any[]) {
                const units = Number(it.units) || 0;
                const price = Number(it.selling_price ?? it.unit_price ?? 0) || 0;
                rows.push({
                    orderId: o.id,
                    orderType: String(o.order_type || "-"),
                    status: String(o.status || "-"),
                    itemName: String(it.name || it.code || "-"),
                    units,
                    price,
                    lineTotal: units * price,
                });
            }
        }
        return rows;
    }, [encounterOrders]);

    const encounterGrandTotal = useMemo(() => {
        return encounterOrders.reduce((sum: number, o: any) => sum + calcOrderTotal(o), 0);
    }, [encounterOrders]);

    return { encounterOrders, encounterItems, encounterGrandTotal };
}
