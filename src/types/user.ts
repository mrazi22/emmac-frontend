export type Role = "admin" | "user" | string;

export interface User {
    id: string;
    username: string;
    first: string;
    last: string;
    email: string;
    phone: string;
    active: boolean;
    role: Role;
    permissions: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
