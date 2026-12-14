// src/services/orders.api.ts
import { http } from "./http";
import type { Visit } from "./visits.api";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export type OrderStatus = "Draft" | "Submitted" | "InBilling" | "Paid" | "Completed" | string;

export type LabOrderStatus = "ordered" | "collected" | "processing" | "completed" | "cancelled";

export type LabOrderInput = {
    test_item_id: string; // catalog item id (lab_test)
    test_code?: string;
    test_name?: string;
    priority?: "routine" | "urgent";
    notes?: string;
};

export type LabOrder = {
    id: string;
    test_item_id: string;
    test_code?: string;
    test_name?: string;
    priority: string;
    notes?: string;
    status: LabOrderStatus;
    ordered_at: string;
    collected_at?: string | null;
    completed_at?: string | null;
    result?: any;
    attachments?: any[];
};

export type OrderItemInput = { id: string; units: number; selling_price: number };

export type OrderInsurance = {
    required: boolean;
    status: "not_required" | "pending" | "approved" | "rejected" | "claimed" | string;
    provider?: string;
    category?: "outpatient" | "inpatient" | string;
    checked_at?: string | null;
    amounts?: {
        total?: number;
        approved?: number;
        patient_balance?: number;
        sha_balance?: number;
    };
};

export type Order = {
    id: string;
    order_type: string;
    status: OrderStatus;
    notes?: string;
    created_at: string;
    updated_at: string;

    // ✅ NEW (optional, backend may include)
    is_archived?: boolean;
    archived_at?: string | null;
    archived_by?: string | null;
    dispensed_at?: string | null;

    visit: Visit;
    created_by: { id: string; username?: string; email?: string; first?: string; last?: string };

    insurance?: OrderInsurance | null;

    insurance_required?: boolean;
    insurance_status?: string;
    insurance_checked_at?: string | null;

    items: Array<{
        id: string;
        code: string;
        name: string;
        category: string;
        unit_price: string;
        units: number;
        selling_price: number;
    }>;

    // backend may include this
    lab_orders?: LabOrder[];
};

/**
 * ✅ Flattened lab queue row returned from GET /orders/queue/lab
 * This avoids loading all orders and filtering client-side.
 */
export type LabQueueRow = {
    order_id: string;
    visit_id?: string;

    // if backend populates visit/patient, we can show names
    patient_name?: string; // optional convenience
    patient_no?: string;

    // lab order fields (flattened)
    lab_order_id: string;
    test_item_id: string;
    test_code?: string;
    test_name?: string;
    lab_status: LabOrderStatus;
    priority: "routine" | "urgent" | string;
    notes?: string;

    ordered_at: string;
    collected_at?: string | null;
    completed_at?: string | null;

    result?: any;
    attachments?: any[];
};

const normalizeInsurance = (o: any) => ({
    ...o,
    insurance:
        o.insurance ?? {
            required: !!o.insurance_required,
            status: o.insurance_status ?? (o.insurance_required ? "pending" : "not_required"),
            checked_at: o.insurance_checked_at ?? null,
            amounts: o.insurance_amounts ?? o.amounts ?? undefined,
        },
});

export const OrdersAPI = {
    list: async (): Promise<Order[]> => {
        const res = await http.get<ApiResp<Order[]>>("/orders");
        const arr = Array.isArray(res.data?.data) ? res.data.data : [];
        return arr.map(normalizeInsurance);
    },

    getById: async (id: string): Promise<Order> => {
        const res = await http.get<ApiResp<Order>>(`/orders/${id}`);
        return normalizeInsurance(res.data.data);
    },

    create: async (payload: any): Promise<Order> => {
        const res = await http.post<ApiResp<Order>>("/orders", payload);
        return normalizeInsurance(res.data.data);
    },

    update: async (id: string, payload: any): Promise<Order> => {
        const res = await http.put<ApiResp<Order>>(`/orders/${id}`, payload);
        return normalizeInsurance(res.data.data);
    },

    listByVisit: async (visitId: string): Promise<Order[]> => {
        const res = await http.get<ApiResp<Order[]>>(`/orders/visit/${visitId}`);
        const arr = Array.isArray(res.data?.data) ? res.data.data : [];
        return arr.map(normalizeInsurance);
    },

    verifyInsurance: async (id: string, payload: any): Promise<Order> => {
        const res = await http.put<ApiResp<Order>>(`/orders/${id}/verify-insurance`, payload);
        const o: any = res.data.data;
        return normalizeInsurance({
            ...o,
            insurance: o.insurance ?? {
                required: !!o.insurance_required,
                status: o.insurance_status ?? (o.insurance_required ? "pending" : "not_required"),
                checked_at: o.insurance_checked_at ?? null,
                amounts: o.insurance_amounts ?? o.amounts ?? payload.amounts ?? undefined,
            },
        });
    },
    listPharmacyQueue: async (opts?: { statuses?: string[]; archived?: boolean }): Promise<Order[]> => {
        const params: string[] = [];

        const statuses = opts?.statuses?.length ? opts.statuses.join(",") : "";
        if (statuses) params.push(`statuses=${encodeURIComponent(statuses)}`);

        if (opts?.archived === true) params.push(`archived=true`);
        if (opts?.archived === false) params.push(`archived=false`);

        const q = params.length ? `?${params.join("&")}` : "";
        const res = await http.get<ApiResp<Order[]>>(`/orders/queue/pharmacy${q}`);

        const arr = Array.isArray(res.data?.data) ? res.data.data : [];
        return arr.map((o: any) => ({
            ...o,
            insurance: o.insurance ?? {
                required: !!o.insurance_required,
                status: o.insurance_status ?? (o.insurance_required ? "pending" : "not_required"),
                checked_at: o.insurance_checked_at ?? null,
                amounts: o.insurance_amounts ?? o.amounts ?? undefined,
            },
        }));
    },


    // =========================
    // ✅ LAB QUEUE (NEW)
    // GET /orders/queue/lab?statuses=ordered,collected,processing
    // =========================
    listLabQueue: async (opts?: { statuses?: LabOrderStatus[] }): Promise<LabQueueRow[]> => {
        const statuses = opts?.statuses?.length ? opts.statuses.join(",") : "";
        const q = statuses ? `?statuses=${encodeURIComponent(statuses)}` : "";
        const res = await http.get<ApiResp<LabQueueRow[]>>(`/orders/queue/lab${q}`);
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    // ✅ Add lab orders to an order
    addLabOrders: async (orderId: string, items: LabOrderInput[]): Promise<Order> => {
        const res = await http.post<ApiResp<Order>>(`/orders/${orderId}/lab-orders`, { items });
        return normalizeInsurance(res.data.data);
    },

    // 🔁 Update lab order status
    updateLabOrderStatus: async (
        orderId: string,
        labOrderId: string,
        status: LabOrderStatus
    ): Promise<Order> => {
        const res = await http.put<ApiResp<Order>>(
            `/orders/${orderId}/lab-orders/${labOrderId}/status`,
            { status }
        );
        return normalizeInsurance(res.data.data);
    },
    listInternalPharmacy: async (): Promise<Order[]> => {
        const res = await http.get<ApiResp<Order[]>>("/orders/pharmacy/internal");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    markInternalReceived: async (id: string, payload: { user_id: string }) => {
        const res = await http.put<ApiResp<Order>>(`/orders/${id}/internal-received`, payload);
        return res.data.data;
    },

    // ✅ INTERNAL PHARMACY QUEUE
    listPharmacyInternalQueue: async (opts?: { statuses?: string[] }): Promise<Order[]> => {
        const statuses = opts?.statuses?.length ? opts.statuses.join(",") : "";
        const res = await http.get<ApiResp<Order[]>>(
            `/orders/pharmacy/internal${statuses ? `?statuses=${encodeURIComponent(statuses)}` : ""}`
        );
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    markInternalReady: async (orderId: string): Promise<Order> => {
        const res = await http.put<ApiResp<Order>>(`/orders/${orderId}/internal-ready`, {});
        return res.data.data;
    },

    dispenseComplete: async (orderId: string, payload: { user_id: string }): Promise<Order> => {
        const res = await http.put<ApiResp<Order>>(`/orders/${orderId}/dispense-complete`, payload);
        return normalizeInsurance(res.data.data);
    },




    // 🧪 Save lab result (and/or attachments)
    updateLabOrderResult: async (
        orderId: string,
        labOrderId: string,
        payload: { result?: any; attachments?: any[] }
    ): Promise<Order> => {
        const res = await http.put<ApiResp<Order>>(
            `/orders/${orderId}/lab-orders/${labOrderId}/result`,
            payload
        );
        return normalizeInsurance(res.data.data);
    },

    listInsurancePending: async (): Promise<Order[]> => {
        const res = await http.get<ApiResp<Order[]>>("/orders/insurance/pending");
        const arr = Array.isArray(res.data?.data) ? res.data.data : [];
        return arr.map(normalizeInsurance);
    },

    createInvoices: async (orderId: string, payload: { created_by: string }) => {
        const res = await http.post<ApiResp<any>>(`/orders/${orderId}/create-invoices`, payload);
        return res.data?.data;
    },
};
