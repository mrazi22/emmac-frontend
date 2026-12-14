// services/patients.api.ts
import { http } from "./http";
import type { ApiResponse } from "../types/api";

export type InsuranceStatus = "pending" | "approved" | "rejected" | string;

export type PatientInsurance = {
    id?: string | null;
    provider?: string | null;
    number?: string | null;     // policy number
    category?: string | null;   // inpatient/outpatient/etc
    status?: InsuranceStatus | null;
    required?: boolean | null;
    checked_at?: string | null;
    [key: string]: any;
};

export type Patient = {
    id: string;
    first: string;
    last: string;
    date_of_birth: string;
    sex: string;
    national_id: string;
    phone: string;
    address: string;
    patient_no?: string | null;
    emergency_contact?: string | null;
    insurance?: PatientInsurance | null;
    created_at: string;
    updated_at: string;
};

export type CreatePatientReq = {
    first: string;
    last: string;
    date_of_birth: string; // yyyy-mm-dd (your server accepts)
    sex: string;
    national_id: string;
    phone: string;
    address: string;
    emergency_contact?: string | null;
    insurance?: PatientInsurance | null;
};

export type UpdatePatientReq = Partial<CreatePatientReq>;

export const PatientsAPI = {
    list: async (): Promise<Patient[]> => {
        const res = await http.get<ApiResponse<Patient[]>>("/patient");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    getById: async (id: string): Promise<Patient> => {
        const res = await http.get<ApiResponse<Patient>>(`/patient/${id}`);
        return res.data.data;
    },

    create: async (payload: CreatePatientReq): Promise<Patient> => {
        const res = await http.post<ApiResponse<Patient>>("/patient", payload);
        return res.data.data;
    },

    update: async (id: string, payload: UpdatePatientReq): Promise<Patient> => {
        const res = await http.put<ApiResponse<Patient>>(`/patient/${id}`, payload);
        return res.data.data;
    },

    // ✅ DELETE /patient/:id
    remove: async (id: string): Promise<void> => {
        await http.delete<ApiResponse<any>>(`/patient/${id}`);
    },
};
