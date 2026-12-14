import { http } from "./http";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export type AdmissionCharge = {
    id: string;
    admission: string;      // backend uses "admission"
    units: number;
    charge_date: string;    // YYYY-MM-DD
    unit_price: any;
    amount: number;

    created_by: string;
    created_at: string;

    // joined in listByAdmission()
    catalog_item?: any; // (ignore if not used)
    catalog?: {
        id: string;
        code?: string;
        name: string;
        category: string;
        unit_price: any;
    } | null;
};

export type AddAdmissionChargePayload = {
    catalog_id: string;
    units?: number;
    date?: string; // YYYY-MM-DD or ISO; backend slices to YYYY-MM-DD
    created_by: string;
};

export type AddAdmissionChargeResp = {
    charge: AdmissionCharge;
    charges: AdmissionCharge[];
};

export const AdmissionChargesAPI = {
    list: async (admissionId: string): Promise<AdmissionCharge[]> => {
        const res = await http.get<ApiResp<AdmissionCharge[]>>(`/admissions/${admissionId}/charges`);
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    create: async (admissionId: string, payload: AddAdmissionChargePayload): Promise<AddAdmissionChargeResp> => {
        const res = await http.post<ApiResp<AddAdmissionChargeResp>>(
            `/admissions/${admissionId}/charges`,
            payload as any
        );
        return res.data.data;
    },
};
