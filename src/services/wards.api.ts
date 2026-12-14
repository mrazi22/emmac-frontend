// src/services/wards.api.ts
import { http } from "./http";
import type { CatalogItem } from "../types/catalog";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

// ✅ define charge kinds (extend later if needed)
export type WardChargeKind = "ward_charge" | "bed_charge" | string;

export type WardCatalogItem = {
    kind: WardChargeKind;

    // new backend format you should aim for:
    catalog_id?: string;

    // populated object (what WardUtils will return)
    catalog?: CatalogItem | null;
};

export type Ward = {
    id: string;
    name: string;
    active: boolean;
    created_at: string;
    updated_at: string;

    /**
     * ✅ NEW preferred field
     * e.g. [{ kind: "ward_charge", catalog: {...} }, { kind: "bed_charge", catalog: {...}}]
     */
    catalog_items?: WardCatalogItem[];

    /**
     * ✅ Legacy field (keep for old wards until you migrate)
     */
    catalog?: CatalogItem | null;
};

export type CreateWardReq = {
    name: string;
    active: boolean;

    /**
     * ✅ NEW create format
     */
    catalog_items: Array<{
        catalog_id: string;
        kind: WardChargeKind;
    }>;

    /**
     * ✅ Optional legacy support (don’t use in new UI)
     */
    catalog?: string;
};

export type UpdateWardReq = Partial<CreateWardReq>;

export const WardsAPI = {
    list: async (): Promise<Ward[]> => {
        const res = await http.get<ApiResp<Ward[]>>("/wards");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    getById: async (id: string): Promise<Ward> => {
        const res = await http.get<ApiResp<Ward>>(`/wards/${id}`);
        return res.data.data;
    },

    create: async (payload: CreateWardReq): Promise<Ward> => {
        const res = await http.post<ApiResp<Ward>>("/wards", payload);
        return res.data.data;
    },

    update: async (id: string, payload: UpdateWardReq): Promise<Ward> => {
        const res = await http.put<ApiResp<Ward>>(`/wards/${id}`, payload);
        return res.data.data;
    },
};
