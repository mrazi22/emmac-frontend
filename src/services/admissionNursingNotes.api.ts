import { http } from "./http";
import type { AdmissionNursingNote } from "../types/admissionCare.types";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export const AdmissionNursingNotesAPI = {
    list: async (admissionId: string): Promise<AdmissionNursingNote[]> => {
        const res = await http.get<ApiResp<AdmissionNursingNote[]>>(`/admissions/${admissionId}/nursing-notes`);
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    create: async (
        admissionId: string,
        payload: { created_by: string; note: string }
    ): Promise<AdmissionNursingNote> => {
        const res = await http.post<ApiResp<AdmissionNursingNote>>(`/admissions/${admissionId}/nursing-notes`, payload);
        return res.data.data;
    },
};
