import { http } from "./http";
import type { User } from "../types/user";

/* =======================
   Shared API response
======================= */
export type ApiResponse<T> = {
    status?: boolean;
    success?: boolean;
    message: string;
    data: T;
};

/* =======================
   Request types
======================= */
export type LoginReq = { identifier: string; password: string };

export type CreateUserReq = {
    username: string;
    first: string;
    last: string;
    email: string;
    phone: string;
    role: string;
    password: string;
    permissions?: Record<string, boolean>;
};

export type UpdateUserReq = {
    active?: boolean;
    role?: string;
    permissions?: Record<string, boolean>;
} & Partial<Omit<CreateUserReq, "password">>;

/* =======================
   Normalized user type
======================= */
export type UserWithBoolPerms = Omit<User, "permissions"> & {
    permissions: Record<string, boolean>;
};

/* =======================
   Helpers
======================= */
const toBoolMap = (v: unknown): Record<string, boolean> => {
    if (!v || typeof v !== "object") return {};
    const obj = v as Record<string, unknown>;

    const out: Record<string, boolean> = {};
    for (const [k, val] of Object.entries(obj)) {
        out[k] = val === true;
    }
    return out;
};

/* =======================
   API
======================= */
export const UsersAPI = {
    /* 🔐 LOGIN → normalized user + the signed token the server issues */
    login: async (payload: LoginReq): Promise<{ user: UserWithBoolPerms; token: string }> => {
        const res = await http.post<ApiResponse<User> & { token: string }>("/users/login", payload);
        const u = res.data.data;

        return {
            user: { ...u, permissions: toBoolMap(u.permissions) },
            token: res.data.token,
        };
    },

    /* 👤 CREATE USER */
    create: async (payload: CreateUserReq) => {
        const res = await http.post<ApiResponse<User>>("/users", payload);
        return res.data;
    },

    /* 📋 LIST USERS (raw backend type is fine here) */
    list: async (): Promise<User[]> => {
        const res = await http.get<ApiResponse<User[] | { users: User[] }>>("/users");

        if (Array.isArray(res.data?.data)) return res.data.data;
        if (Array.isArray((res.data?.data as any)?.users)) return (res.data.data as any).users;
        return [];
    },

    /* ✏️ UPDATE USER */
    update: async (id: string, payload: UpdateUserReq) => {
        const res = await http.put<ApiResponse<User>>(`/users/${id}`, payload);
        return res.data;
    },

    /* 🗑 DELETE USER */
    remove: async (id: string) => {
        const res = await http.delete<ApiResponse<unknown>>(`/users/${id}`);
        return res.data;
    },
};
