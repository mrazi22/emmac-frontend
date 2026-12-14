import { http } from "./http";

export type AdmissionDayVitals = {
    id: string;
    admission_day: string; // admission_day_id
    recorded_by: string;
    recorded_at: string;

    temperature_c?: string | number | null;
    bp_systolic?: number | null;
    bp_diastolic?: number | null;
    pulse_bpm?: number | null;
    respiratory_rate?: number | null;
    spo2_percent?: number | null;

    weight_kg?: number | null;
    height_cm?: number | null;
    pain_score?: number | null;
    rbs_mmol_l?: number | null;
    urine_output_ml?: number | null;

    notes?: string | null;

    created_at: string;
    updated_at: string;
};

export type CreateAdmissionDayVitalsReq = {
    admission_day: string;
    recorded_by: string;
    temperature_c?: number | string;
    bp_systolic?: number;
    bp_diastolic?: number;
    pulse_bpm?: number;
    respiratory_rate?: number;
    spo2_percent?: number;

    weight_kg?: number;
    height_cm?: number;
    pain_score?: number;
    rbs_mmol_l?: number;
    urine_output_ml?: number;

    notes?: string;
};

export const AdmissionDayVitalsAPI = {
    /** POST /daily-vitals */
    create: async (payload: CreateAdmissionDayVitalsReq): Promise<AdmissionDayVitals> => {
        const res = await http.post(`/daily-vitals`, payload);
        return res.data.data;
    },

    /** GET /daily-vitals/day/:admissionDayId */
    listByDay: async (admissionDayId: string): Promise<AdmissionDayVitals[]> => {
        const res = await http.get(`/daily-vitals/day/${admissionDayId}`);
        return res.data.data || [];
    },
};