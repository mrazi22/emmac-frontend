// services/admissions.api.ts
import { http } from "./http";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export type InsuranceLifecycle =
    | "not_required"
    | "pending"
    | "approved"
    | "rejected"
    | "claimed"
    | string;

export type AdmissionInsurance = {
    required?: boolean;
    status?: InsuranceLifecycle;
    provider?: string;
    category?: "inpatient" | string;
    checked_at?: string | null;
    // optional if you add later in backend:
    amounts?: { total?: number; approved?: number; patient_balance?: number };
};

export type AdmissionStatus = "Admitted" | "Discharged" | string;

export type Admission = {
    id: string;
    status: AdmissionStatus;
    admitted_at: string;
    discharged_at: string | null;
    created_at: string;
    updated_at: string;

    insurance?: AdmissionInsurance | null;

    ward?: { id: string; name: string };
    bed?: { id: string; number: string; status?: string };

    // older records link to a visit directly; newer ones go via note -> triage -> visit
    visit?: any;
    note?: any;
    order?: any;

    archived?: boolean;
};

export const AdmissionsAPI = {
    list: async (): Promise<Admission[]> => {
        const res = await http.get<ApiResp<Admission[]>>("/admissions");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    listActive: async (): Promise<Admission[]> => {
        const res = await http.get<ApiResp<Admission[]>>("/admissions/active");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    listArchived: async (): Promise<Admission[]> => {
        const res = await http.get<ApiResp<Admission[]>>("/admissions/archived");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    getById: async (id: string): Promise<Admission> => {
        const res = await http.get<ApiResp<Admission>>(`/admissions/${id}`);
        return res.data.data;
    },

    create: async (payload: {
        note: string;
        order: string;
        ward: string;
        bed: string;
        created_by: string;
        insurance: AdmissionInsurance;
    }): Promise<Admission> => {
        const res = await http.post<ApiResp<Admission>>("/admissions", payload);
        return res.data.data;
    },

    discharge: async (id: string): Promise<Admission> => {
        const res = await http.put<ApiResp<Admission>>(`/admissions/${id}/discharge`, {});
        return res.data.data;
    },
// ✅ NEW: PATCH/PUT /admissions/:id/insurance (your dedicated endpoint)
    updateInsurance: async (
        id: string,
        payload: {
            insurance: {
                status: InsuranceLifecycle;
                checked_at?: string | null;
                provider?: string;
                category?: "inpatient" | string;
                required?: boolean;
                amounts?: {
                    total?: number;
                    approved?: number;
                    patient_balance?: number;
                };
            };
        }
    ): Promise<Admission> => {
        const res = await http.put<ApiResp<Admission>>(`/admissions/${id}/insurance`, payload as any);
        return res.data.data;
    },

};
