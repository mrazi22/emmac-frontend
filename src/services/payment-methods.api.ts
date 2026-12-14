import { http } from "./http";
import type { PaymentMethod } from "../types/payment";

type ApiList<T> = {
    status?: boolean;
    success?: boolean;
    message?: string;
    data: T;
};

export type CreatePaymentMethodReq = {
    gateway: string; // gatewayId
    name: string;
    is_enabled: boolean;
    configurations: Array<{ key: string; value: string }>;
};

export const PaymentMethodsAPI = {
    list: async (): Promise<PaymentMethod[]> => {
        const res = await http.get<ApiList<PaymentMethod[]>>("/payment/method");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    listByGateway: async (gatewayId: string): Promise<PaymentMethod[]> => {
        const res = await http.get<ApiList<PaymentMethod[]>>(
            `/payment/method/gateway/${gatewayId}`
        );
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    create: async (payload: CreatePaymentMethodReq): Promise<PaymentMethod> => {
        const res = await http.post<ApiList<PaymentMethod>>(
            "/payment/method",
            payload
        );
        return res.data.data;
    },
};
