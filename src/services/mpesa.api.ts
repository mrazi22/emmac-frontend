// src/services/mpesa.api.ts
import { http } from "./http";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export const MpesaAPI = {
    // ✅ OLD: single transaction STK push
    stkPush: async (payload: any) => {
        const res = await http.post<ApiResp<any>>("/payment/mpesa/pay", payload);
        return res.data;
    },

    // ✅ OLD: single invoice cash pay
    cashPay: async (payload: {
        invoice: string;
        amount: number;
        performed_by: string;
        notes?: string;
        method?: string; // keep optional if backend expects it later
    }) => {
        const res = await http.post<ApiResp<any>>("/payment/mpesa/cash", payload);
        return res.data;
    },

    // ✅ NEW: visit-level STK (creates PaymentIntent + initiates STK)
    visitStkPush: async (
        visitId: string,
        payload: {
            phoneNumber: string;
            amount: number;
            method: string; // payment method id (the server looks up the gateway credentials)
        }
    ) => {
        const res = await http.post<ApiResp<any>>(`/payment/mpesa/visit/${visitId}/stk`, payload);
        return res.data; // expect { intent_id, mpesa }
    },

    // ✅ NEW: get intent status (polling)
    getIntentById: async (intentId: string) => {
        const res = await http.get<ApiResp<any>>(`/payment/mpesa/intent/${intentId}`);
        return res.data?.data;
    },

    // ✅ NEW (optional): manual mpesa code attach for intent
    markIntentPaidManually: async (intentId: string, payload: { mpesa_code: string }) => {
        const res = await http.post<ApiResp<any>>(`/payment/mpesa/intent/${intentId}/manual`, payload);
        return res.data?.data;
    },
};
