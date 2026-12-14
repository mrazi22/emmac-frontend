import { http } from "./http";

type ApiResp<T> = {
    status?: boolean;
    success?: boolean;
    message?: string;
    data: T;
};

export type Charge = {
    id: string;
    amount: string;
    charged_at: string;
    created_at: string;
    updated_at: string;

    catalog: {
        id: string;
        code: string;
        name: string;
        category: string;
        unit_price: string;
    };

    admission: {
        id: string;
        status: string;
        admitted_at?: string;
        discharged_at?: string | null;
    };

    performed_by?: {
        id: string;
        username?: string;
        email?: string;
    };
};

export type CreateChargeReq = {
    catalog: string;
    admission: string;
    amount: number;
    performed_by: string;
};

export const ChargesAPI = {
    list: async (): Promise<Charge[]> => {
        const res = await http.get<ApiResp<Charge[]>>("/charges");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    listByAdmission: async (admissionId: string): Promise<Charge[]> => {
        const res = await http.get<ApiResp<Charge[]>>(
            `/charges/admission/${admissionId}`
        );
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    create: async (payload: CreateChargeReq): Promise<Charge> => {
        const res = await http.post<ApiResp<Charge>>("/charges", payload);
        return res.data.data;
    },
};
