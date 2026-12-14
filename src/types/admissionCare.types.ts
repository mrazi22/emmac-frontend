export type AdmissionVital = {
    id: string;
    admission_id: string;
    recorded_at: string;
    created_at?: string;
    created_by?: any; // populated user object
    temperature?: string;
    bp_systolic?: number;
    bp_diastolic?: number;
    pulse?: number;
    resp_rate?: number;
    spo2?: string;
    weight_kg?: string;
    notes?: string;
};

export type AdmissionNursingNote = {
    id: string;
    admission_id: string;
    created_at: string;
    created_by?: any; // populated user object
    note: string;
};
