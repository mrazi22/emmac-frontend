import type { User } from "./user";

export type Patient = {
    id: string;
    first: string;
    last: string;
    date_of_birth: string;
    sex: string;
    national_id: string;
    phone: string;
    address: string;
    created_at: string;
    updated_at: string;
};

export type Visit = {
    id: string;
    patient: Patient;
    visit_number: string;
    status: string;
    created_by: User;
    created_at: string;
    updated_at: string;
};

export type Triage = {
    id: string;
    visit: Visit;
    temperature: string | number;
    bp_systolic: number;
    bp_diastolic: number;
    pulse: number;
    resp_rate: number;
    spo2: string | number;
    weight_kg: string | number;
    height_cm: string | number;
    chief_complaint: string;
    notes?: string;
    recorded_by: User;
    created_at: string;
    updated_at: string;
};

export type CreateTriageReq = {
    visit: string; // visit id
    temperature: number;
    bp_systolic: number;
    bp_diastolic: number;
    pulse: number;
    resp_rate: number;
    spo2: number;
    weight_kg: number;
    height_cm: number;
    chief_complaint: string;
    notes?: string;
    recorded_by: string; // user id
};

export type UpdateTriageReq = Partial<Omit<CreateTriageReq, "visit" | "recorded_by">>;
