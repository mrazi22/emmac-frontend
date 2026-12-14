// src/services/beds.api.ts
import { http } from "./http";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export type BedStatus = "Available" | "Occupied" | "Maintenance" | string;

export type Bed = {
    id: string;
    number: string;
    status: BedStatus;
    created_at: string;
    updated_at: string;
    ward?: {
        id: string;
        name: string;
        active: boolean;
        created_at: string;
        updated_at: string;
        catalog?: any;
    };
};

export type CreateBedReq = {
    ward: string;
    number: string;
    status: BedStatus;
};

export type UpdateBedReq = Partial<CreateBedReq>;

export const BedsAPI = {
    list: async (): Promise<Bed[]> => {
        const res = await http.get<ApiResp<Bed[]>>("/beds");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    getById: async (id: string): Promise<Bed> => {
        const res = await http.get<ApiResp<Bed>>(`/beds/${id}`);
        return res.data.data;
    },

    create: async (payload: CreateBedReq): Promise<Bed> => {
        const res = await http.post<ApiResp<Bed>>("/beds", payload);
        return res.data.data;
    },

    update: async (id: string, payload: UpdateBedReq): Promise<Bed> => {
        const res = await http.put<ApiResp<Bed>>(`/beds/${id}`, payload);
        return res.data.data;
    },
};
