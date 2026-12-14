import { http } from "./http";
import type { CatalogItem, CreateCatalogReq, UpdateCatalogReq } from "../types/catalog";

type ApiResp<T> = {
    status?: boolean;
    success?: boolean;
    message?: string;
    data: T;
};

export const CatalogAPI = {
    list: async (): Promise<CatalogItem[]> => {
        const res = await http.get<ApiResp<CatalogItem[]>>("/catalog");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    getById: async (id: string): Promise<CatalogItem> => {
        const res = await http.get<ApiResp<CatalogItem>>(`/catalog/${id}`);
        return res.data.data;
    },

    getByCode: async (code: string): Promise<CatalogItem> => {
        const res = await http.get<ApiResp<CatalogItem>>(
            `/catalog/code/${encodeURIComponent(code)}`
        );
        return res.data.data;
    },

    create: async (payload: CreateCatalogReq): Promise<CatalogItem> => {
        const res = await http.post<ApiResp<CatalogItem>>("/catalog", payload);
        return res.data.data;
    },

    update: async (id: string, payload: UpdateCatalogReq): Promise<CatalogItem> => {
        const res = await http.put<ApiResp<CatalogItem>>(`/catalog/${id}`, payload);
        return res.data.data;
    },

    remove: async (id: string): Promise<void> => {
        await http.delete<ApiResp<null>>(`/catalog/${id}`);
    },
    // ✅ Pharmacy filter helper (no backend change required)
    listPharmacy: async (): Promise<CatalogItem[]> => {
        const res = await http.get<ApiResp<CatalogItem[]>>("/catalog");
        const all = Array.isArray(res.data?.data) ? res.data.data : [];
        return all.filter(
            (it) => it.category === "pharmacy_drug" || it.category === "pharmacy_supply"
        );
    },

    // ✅ Stock movement
    stockIncrease: async (id: string, amount: number): Promise<CatalogItem> => {
        const res = await http.post<ApiResp<CatalogItem>>(`/catalog/${id}/stock/increase`, { amount });
        return res.data.data;
    },

    stockDecrease: async (id: string, amount: number): Promise<CatalogItem> => {
        const res = await http.post<ApiResp<CatalogItem>>(`/catalog/${id}/stock/decrease`, { amount });
        return res.data.data;
    },
};
