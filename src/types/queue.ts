import type { Ticket } from "./tickets";
import type { User } from "./user";

export type QueueItem = {
    id: string;
    ticket: Ticket;
    action: string; // "Queued" | "Started" | "Skipped" | "Served" | etc
    performed_by: User;
    created_at: string;
    updated_at: string;
};
