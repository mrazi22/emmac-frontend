// services/tickets.api.ts  ✅ updated to your NEW backend shape (picked_by/picked_at)
import { http } from "./http";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export type TicketStatus = "queued" | "in_progress" | "completed" | string;
export type TicketPriority = "emergency" | "urgent" | "normal" | string;

export type PersonLite = {
    id: string;
    first?: string;
    last?: string;
    username?: string;
    email?: string;
    phone?: string;
    permissions?: Record<string, boolean>;
};

export type Ticket = {
    id: string;
    ticket_no: string;
    status: TicketStatus;
    priority: TicketPriority;
    department: string;
    created_at: string;
    updated_at: string;

    triage: {
        id: string;
        chief_complaint?: string;
        notes?: string;
        temperature?: string | number;
        bp_systolic?: number;
        bp_diastolic?: number;
        pulse?: number;
        resp_rate?: number;
        spo2?: string | number;
        weight_kg?: string | number;
        height_cm?: string | number;

        recorded_by?: PersonLite;

        visit: {
            id: string;
            visit_number: string;
            status: string;
            patient: {
                id: string;
                first: string;
                last: string;
                sex?: string;
                date_of_birth?: string;
                phone?: string;
                national_id?: string;
                address?: string;
                patient_no?: string | null;
            };
        };
    };

    // ✅ NEW
    picked_by?: PersonLite | null;
    picked_at?: string | null;
};

export type CreateTicketReq = {
    triage: string;
    ticket_no: string;
    status: TicketStatus;
    priority: TicketPriority;
    department: string;
};

export type UpdateTicketReq = Partial<Pick<Ticket, "status" | "department" | "priority">> & {
    // ✅ NEW fields your backend accepts
    picked_by?: string | null; // user id
    picked_at?: string | null; // ISO string
};

export const TicketsAPI = {
    list: async (): Promise<Ticket[]> => {
        const res = await http.get<ApiResp<Ticket[]>>("/tickets");
        return Array.isArray(res.data?.data) ? res.data.data : [];
    },

    getById: async (id: string): Promise<Ticket> => {
        const res = await http.get<ApiResp<Ticket>>(`/tickets/${id}`);
        return res.data.data;
    },

    create: async (payload: CreateTicketReq): Promise<Ticket> => {
        const res = await http.post<ApiResp<Ticket>>("/tickets", payload);
        return res.data.data;
    },

    update: async (id: string, payload: UpdateTicketReq): Promise<Ticket> => {
        const res = await http.put<ApiResp<Ticket>>(`/tickets/${id}`, payload);
        return res.data.data;
    },
};
