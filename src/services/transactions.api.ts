// src/services/transactions.api.ts
import { http } from "./http";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

const unwrapTx = (data: any) => {
    // backend sometimes returns { transaction, invoice, totals }
    if (data?.transaction?.id) return data.transaction;
    return data; // fallback if backend returns tx directly
};

export type TxStatus = "Pending" | "Success" | "Failed" | "Cancelled";

export type PaymentTransaction = {
    id: string;
    status?: string;
    amount?: number;
    method?: any;
    invoice?: any;
    phone?: string;
    created_at?: string;
    updated_at?: string;
    [key: string]: any; // because your backend sometimes returns different shapes
};


export const TransactionsAPI = {
    list: async (): Promise<any[]> => {
        const res = await http.get<ApiResp<any>>("/payment/transactions");
        const d = res.data?.data;
        return Array.isArray(d) ? d.map(unwrapTx) : [];
    },

    getById: async (id: string): Promise<any> => {
        const res = await http.get<ApiResp<any>>(`/payment/transactions/${id}`);
        return unwrapTx(res.data?.data);
    },
    async payVisit(visitId: string, body: any) {
        const res = await http.post<ApiResp<any>>(`/payment/transactions/visit/${visitId}/pay`, body);
        return res.data?.data;
    },




    create: async (payload: any): Promise<any> => {
        const res = await http.post<ApiResp<any>>("/payment/transactions", payload);
        return unwrapTx(res.data?.data);
    },

    update: async (id: string, payload: any): Promise<any> => {
        const res = await http.put<ApiResp<any>>(`/payment/transactions/${id}`, payload);
        return unwrapTx(res.data?.data);
    },
};
