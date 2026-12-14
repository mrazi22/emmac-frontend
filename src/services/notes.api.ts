// services/notes.api.ts
import { http } from "./http";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export type AdmitStatus = "requested" | "admitted" | "rejected" | string;

export type ClinicalNote = {
    id: string;
    complaint?: string;
    assessment?: string;
    diagnosis?: string;
    plan?: string;

    // ✅ admission fields
    admit_requested?: boolean;
    admit_reason?: string;
    admit_status?: AdmitStatus;

    created_at?: string;
    updated_at?: string;

    doctor?: {
        id: string;
        username?: string;
        email?: string;
        first?: string;
        last?: string;
    };

    triage?: {
        id: string;
        temperature?: string;
        bp_systolic?: number;
        bp_diastolic?: number;
        pulse?: number;
        resp_rate?: number;
        spo2?: string;
        weight_kg?: string;
        height_cm?: string;
        chief_complaint?: string;
        notes?: string;

        visit?: {
            id: string;
            visit_number?: string;
            status?: string;
            patient?: {
                id: string;
                first?: string;
                last?: string;
                patient_no?: string | null;
                phone?: string | null;
            };
        };
    };
};

export type CreateNoteReq = {
    triage: string;
    doctor: string;
    complaint: string;
    assessment: string;
    diagnosis: string;
    plan: string;

    // ✅ admission request
    admit_requested?: boolean;
    admit_reason?: string;
};

export const NotesAPI = {
    list: async (): Promise<ClinicalNote[]> => {
        const res = await http.get<ApiResp<ClinicalNote[]>>("/notes");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    byTriage: async (triageId: string): Promise<ClinicalNote[]> => {
        const all = await NotesAPI.list();
        return all.filter((n) => n?.triage?.id === triageId);
    },

    create: async (payload: CreateNoteReq): Promise<ClinicalNote> => {
        const res = await http.post<ApiResp<ClinicalNote>>("/notes", payload);
        return res.data.data;
    },

    getById: async (id: string): Promise<ClinicalNote> => {
        const res = await http.get<ApiResp<ClinicalNote>>(`/notes/${id}`);
        return res.data.data;
    },
};
