import { http } from "./http";

export type NursingNote = {
    id: string;
    admission_day_id?: string; // keep if backend returns it
    admission_day?: string;    // add if backend returns it
    vitals?: any;
    observation?: string;
    intervention?: string;
    progress?: string;
    nurse?: { id: string; username?: string };
    created_by?: string;       // optional if returned
    created_at: string;
};

export type CreateNursingNoteReq = {
    admission_day: string;     // ✅ backend expects this
    created_by: string;        // ✅ backend expects this
    vitals?: any;
    observation?: string;
    intervention?: string;
    progress?: string;
};

export const NursingNotesAPI = {
    listByDay: async (dayId: string): Promise<NursingNote[]> => {
        const res = await http.get(`/nursing-notes/day/${dayId}`);
        return res.data.data || [];
    },

    // ✅ FIX: send admission_day + created_by
    create: async (payload: CreateNursingNoteReq) => {
        const res = await http.post(`/nursing-notes`, payload);
        return res.data.data;
    },
};
