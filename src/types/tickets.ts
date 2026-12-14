import type { Triage } from "./triage.ts"; // or wherever your Triage type is

export type TicketStatus = "queued" | "started" | "completed";
export type TicketPriority = "emergency" | "urgent" | "normal";

export type Ticket = {
    id: string;
    ticket_no: string;
    status: TicketStatus;
    priority: TicketPriority;
    department: string;
    created_at: string;
    updated_at: string;
    triage: Triage;
};

export type CreateTicketReq = {
    triage: string; // triage id
    ticket_no: string;
    status: TicketStatus;     // queued
    priority: TicketPriority; // emergency/urgent/normal
    department: string;
};

export type UpdateTicketReq = Partial<Pick<CreateTicketReq, "status" | "priority" | "department">>;
