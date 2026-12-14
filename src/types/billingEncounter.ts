import type { Order } from "../services/orders.api";

export type BillingEncounter = {
    visitId: string;
    visitNumber: string;
    patientNo?: string;
    patientName: string;

    // raw orders in this visit
    orders: Order[];

    // stats
    ordersCount: number;
    itemsCount: number;

    insurance: {
        required: boolean;
        status: string; // pending/approved/not_required...
        provider?: string;
        category?: string;
    };

    // totals across all orders
    total: number;
    shaAmount: number;        // sum(insurance.amounts.approved)
    patientPayable: number;   // sum(insurance.amounts.patient_balance OR total if cash)
};