import { http } from "./http";
import type { AdmissionVital } from "../types/admissionCare.types";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export const AdmissionVitalsAPI = {
    list: async (admissionId: string): Promise<AdmissionVital[]> => {
        const res = await http.get<ApiResp<AdmissionVital[]>>(`/admissions/${admissionId}/vitals`);
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    create: async (
        admissionId: string,
        payload: {
            created_by: string;
            recorded_at?: string | null;
            temperature?: string;
            bp_systolic?: number | null;
            bp_diastolic?: number | null;
            pulse?: number | null;
            resp_rate?: number | null;
            spo2?: string;
            weight_kg?: string;
            notes?: string;
        }
    ): Promise<AdmissionVital> => {
        const res = await http.post<ApiResp<AdmissionVital>>(`/admissions/${admissionId}/vitals`, payload);
        return res.data.data;
    },
};
