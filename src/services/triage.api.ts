import { http } from "./http";
import type { ApiResponse } from "../types/api";
import type { Visit } from "./visits.api";

export type CreateTriageReq = {
    visit: string; // visit UUID
    recorded_by: string; // user UUID
    chief_complaint: string;
    notes?: string;

    temperature?: number;
    bp_systolic?: number;
    bp_diastolic?: number;
    pulse?: number;
    resp_rate?: number;
    spo2?: number;
    weight_kg?: number;
    height_cm?: number;
};

export type UpdateTriageReq = Partial<Omit<CreateTriageReq, "visit" | "recorded_by">>;

export type Triage = {
    id: string;
    visit: Visit;

    temperature: string | null;
    bp_systolic: number | null;
    bp_diastolic: number | null;
    pulse: number | null;
    resp_rate: number | null;
    spo2: string | null;
    weight_kg: string | null;
    height_cm: string | null;

    chief_complaint: string;
    notes: string | null;

    recorded_by: {
        id: string;
        username?: string;
        email?: string;
    };

    created_at: string;
    updated_at: string;
};

export const TriageAPI = {
    create: async (payload: CreateTriageReq): Promise<Triage> => {
        const res = await http.post<ApiResponse<Triage>>("/triage", payload);
        return res.data.data;
    },

    list: async (): Promise<Triage[]> => {
        const res = await http.get<ApiResponse<Triage[]>>("/triage");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    byVisit: async (visitId: string): Promise<Triage[]> => {
        const res = await http.get<ApiResponse<Triage[]>>(`/triage/visit/${visitId}`);
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    update: async (id: string, payload: UpdateTriageReq): Promise<Triage> => {
        const res = await http.put<ApiResponse<Triage>>(`/triage/${id}`, payload);
        return res.data.data;
    },
};
