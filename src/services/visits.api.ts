import { http } from "./http";
import type { ApiResponse } from "../types/api";

export type VisitStatus =
    | "REGISTERED"
    | "TRIAGED"
    | "IN_DOCTOR"
    | "IN_PHARMACY"
    | "ADMITTED"
    | "DISCHARGED"
    | "COMPLETED"
    | "PENDING_REG_FEE";


export const STATUSES: VisitStatus[] = [
    "REGISTERED",
    "TRIAGED",
    "IN_DOCTOR",
    "IN_PHARMACY",
    "ADMITTED",
    "DISCHARGED",
    "COMPLETED",
    "PENDING_REG_FEE",
];

export type Visit = {
    id: string;
    visit_number: string;
    status: VisitStatus;
    created_at: string;
    updated_at: string;

    patient: {
        id: string;
        first: string;
        last: string;
        phone?: string;
        national_id?: string;

        patient_no?: string;
        date_of_birth?: string;
    };

    created_by: {
        id: string;
        first: string;
        last: string;
        username?: string;
        email?: string;
    };
};

export type CreateVisitReq = {
    patient: string; // patient id
    created_by: string; // user id
    visit_number: string;
    status: VisitStatus;
};

export type UpdateVisitReq = Partial<Pick<CreateVisitReq, "visit_number" | "status">>;

export const VisitsAPI = {
    list: async (): Promise<Visit[]> => {
        const res = await http.get<ApiResponse<Visit[]>>("/visit");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    getById: async (id: string): Promise<Visit> => {
        const res = await http.get<ApiResponse<Visit>>(`/visit/${id}`);
        return res.data.data;
    },
    listByPatient: async (patientId: string): Promise<Visit[]> => {
        const res = await http.get<ApiResponse<Visit[]>>(`/patient/${patientId}/visits`);
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    create: async (payload: CreateVisitReq): Promise<Visit> => {
        const res = await http.post<ApiResponse<Visit>>("/visit", payload);
        return res.data.data;
    },

    update: async (id: string, payload: UpdateVisitReq): Promise<Visit> => {
        const res = await http.put<ApiResponse<Visit>>(`/visit/${id}`, payload);
        return res.data.data;
    },
};
