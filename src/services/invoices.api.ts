import { http } from "./http";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export type InvoiceStatus =
    | "Pending"
    | "Paid"
    | "Cancelled"
    | "Claimed"
    | "Submitted"
    | string;

export type InvoicePayer = "PATIENT" | "SHA" | string;

export type Invoice = {
    id: string;
    invoice_no: string;
    status: InvoiceStatus;
    total_amount: string;
    payer?: InvoicePayer;
    created_at: string;
    updated_at: string;

    order: { id: string; status?: string; visit?: { id: string; visit_number: string } };
    created_by: { id: string; username?: string; email?: string; first?: string; last?: string };
};

export type CreateInvoiceReq = {
    order: string;
    invoice_no: string;
    status: InvoiceStatus;
    total_amount: number;
    created_by: string;
    payer?: InvoicePayer; // optional (backend defaults to PATIENT)
};

export type UpdateInvoiceReq = Partial<Pick<CreateInvoiceReq, "status" | "total_amount" | "payer">>;

export type SplitInvoicesResp = {
    invoices: Invoice[];
    totals: { total: number; approved: number; patient_balance: number };
};

export const InvoicesAPI = {
    list: async (): Promise<Invoice[]> => {
        const res = await http.get<ApiResp<Invoice[]>>("/payment/invoices");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    getById: async (id: string): Promise<Invoice> => {
        const res = await http.get<ApiResp<Invoice>>(`/payment/invoices/${id}`);
        return res.data.data;
    },

    // ✅ GET /payment/invoices/order/:orderId
    listByOrder: async (orderId: string): Promise<Invoice[]> => {
        const res = await http.get<ApiResp<Invoice[]>>(`/payment/invoices/order/${orderId}`);
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    create: async (payload: CreateInvoiceReq): Promise<Invoice> => {
        const res = await http.post<ApiResp<Invoice>>("/payment/invoices", payload);
        return res.data.data;
    },
    remove: async (id: string) => {
        await http.delete<ApiResp<null>>(`/payment/invoices/${id}`);
    },


    update: async (id: string, payload: UpdateInvoiceReq): Promise<Invoice> => {
        const res = await http.put<ApiResp<Invoice>>(`/payment/invoices/${id}`, payload);
        return res.data.data;
    },

    // ✅ POST /payment/invoices/order/:orderId/split
    splitByOrder: async (orderId: string): Promise<SplitInvoicesResp> => {
        const res = await http.post<ApiResp<SplitInvoicesResp>>(
            `/payment/invoices/order/${orderId}/split`,
            {}
        );
        return res.data.data;
    },

    // ✅ POST /payment/invoices/order/:orderId/sync
    // Re-sync totals if order items changed (only updates Pending invoices in backend)
    syncByOrder: async (orderId: string): Promise<SplitInvoicesResp | Invoice[]> => {
        const res = await http.post<ApiResp<any>>(`/payment/invoices/order/${orderId}/sync`, {});
        return res.data.data;
    },
};
