// services/insuranceDesk.api.ts
import { http } from "./http";
import type { Order } from "./orders.api";
import type { Admission, InsuranceLifecycle } from "./admissions.api";
import type { Invoice } from "./invoices.api";

type ApiResp<T> = {
    status?: boolean;
    success?: boolean;
    message?: string;
    data: T;
};

export const InsuranceDeskAPI = {
    listPendingOrders: async (): Promise<Order[]> => {
        const res = await http.get<ApiResp<Order[]>>("/orders/insurance/pending");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    // ✅ FIXED: correct payload contract
    verifyOrderInsurance: async (
        orderId: string,
        payload: {
            status: "approved" | "rejected" | "claimed";
            insurance_approved_amount?: number;
        }
    ): Promise<Order> => {
        const res = await http.put<ApiResp<Order>>(
            `/orders/${orderId}/verify-insurance`,
            payload
        );
        return res.data.data;
    },

    createSplitInvoices: async (orderId: string, created_by: string): Promise<Invoice[]> => {
        const res = await http.post<ApiResp<Invoice[]>>(
            `/orders/${orderId}/create-invoices`,
            { created_by }
        );
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    listAdmissions: async (): Promise<Admission[]> => {
        const res = await http.get<ApiResp<Admission[]>>("/admissions");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    // ✅ admission insurance update (NOT admission.status)
    updateAdmissionInsurance: async (
        admissionId: string,
        status: InsuranceLifecycle
    ): Promise<Admission> => {
        const res = await http.put<ApiResp<Admission>>(`/admissions/${admissionId}`, {
            insurance: {
                status,
                checked_at: new Date().toISOString(),
            },
        } as any);

        return res.data.data;
    },
};
