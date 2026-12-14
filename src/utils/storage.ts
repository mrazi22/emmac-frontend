const KEY = "hms_auth";

export type AuthMode = "admin" | "user";

export type AuthUser = {
    id: string;
    role: string; // "admin" | "user" | "receptionist" | "nurse" | ...
    email?: string;
    username?: string;
    permissions?: Record<string, boolean>;
};

export type AuthState = {
    user?: AuthUser;
    mode?: AuthMode;
    /** Signed token issued by the server at login. Without it every API call is rejected. */
    token?: string;
};

export const storage = {
    get: (): AuthState => {
        try {
            return JSON.parse(localStorage.getItem(KEY) || "{}");
        } catch {
            return {};
        }
    },
    set: (state: AuthState) => localStorage.setItem(KEY, JSON.stringify(state)),
    clear: () => localStorage.removeItem(KEY),
    token: (): string | undefined => {
        try {
            return (JSON.parse(localStorage.getItem(KEY) || "{}") as AuthState).token;
        } catch {
            return undefined;
        }
    },
};
