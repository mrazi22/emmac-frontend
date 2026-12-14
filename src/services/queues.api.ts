import { http } from "./http";
import type { QueueItem } from "../types/queue";

type ApiResp<T> = { status?: boolean; success?: boolean; message?: string; data: T };

export type CreateQueueReq = {
    ticket: string;          // ticket uuid
    action: string;          // "Queued" | "Started" ...
    performed_by: string;    // user uuid
};

export const QueuesAPI = {
    list: async (): Promise<QueueItem[]> => {
        const res = await http.get<ApiResp<QueueItem[]>>("/queues");
        return Array.isArray(res.data.data) ? res.data.data : [];
    },

    create: async (payload: CreateQueueReq): Promise<QueueItem> => {
        const res = await http.post<ApiResp<QueueItem>>("/queues", payload);
        return res.data.data;
    },
};
