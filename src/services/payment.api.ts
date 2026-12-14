import { http } from "./http";
import type { PaymentGateway } from "../types/payment";

type ApiResp<T> = {
    success?: boolean;
    status?: boolean;
    message?: string;
    data: T;
};

export type CreateGatewayReq = {
    name: string;
    code: string;
    display_name: string;
    description?: string;
    enabled: boolean;
    required: boolean;
    fields: Array<{
        name: string;
        label: string;
        required: boolean;
        value?: string; // ✅ add this
    }>;
};


export type UpdateGatewayReq = Partial<CreateGatewayReq> & {
    // if your backend supports config values, add:
    // config?: Record<string, string>;
};

export const PaymentGatewaysAPI = {
    list: async (): Promise<PaymentGateway[]> => {
        const res = await http.get<ApiResp<PaymentGateway[]>>("/payment/gateway");
        const data = res.data?.data;
        return Array.isArray(data) ? data : [];
    },

    create: async (payload: CreateGatewayReq): Promise<PaymentGateway[]> => {
        // your response example returns data: [ ... ]
        const res = await http.post<ApiResp<PaymentGateway[]>>(
            "/payment/gateway",
            payload
        );
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    update: async (id: string, payload: UpdateGatewayReq): Promise<PaymentGateway> => {
        const res = await http.put<ApiResp<PaymentGateway>>(
            `/payment/gateway/${id}`,
            payload
        );
        return res.data.data;
    },
};
