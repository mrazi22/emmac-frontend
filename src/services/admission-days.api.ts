// services/admission-days.api.ts
import { http } from "./http";

export type AdmissionDay = {
    id: string;
    admission_id: string;
    day_date: string;
    created_at: string;
};

export const AdmissionDaysAPI = {
    listByAdmission: async (admissionId: string): Promise<AdmissionDay[]> => {
        const res = await http.get(`/admission-day/admissions/${admissionId}`);
        return res.data.data || [];
    },

    // ✅ FIX: server expects admission + created_by
    getOrCreateToday: async (payload: {
        admission: string;
        created_by: string;
    }): Promise<AdmissionDay> => {
        const res = await http.post(`/admission-day/today`, payload);
        return res.data.data;
    },
};
