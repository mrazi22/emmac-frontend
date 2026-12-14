import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { storage, type AuthState, type AuthMode } from "../utils/storage";

type AuthedUser = {
    id: string;
    role: string;
    username?: string;
    email?: string;
    permissions?: Record<string, boolean>;
};

type AuthCtx = {
    auth: AuthState;
    /** Call after a successful login (password or OTP) with the token the server returned. */
    setUserFromLogin: (user: AuthedUser, token: string) => void;
    logout: () => void;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [auth, setAuth] = useState<AuthState>(() => storage.get());

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAuth(storage.get());
    }, []);

    // http.ts clears storage and fires this when the server answers 401 (expired / revoked token).
    useEffect(() => {
        const onExpired = () => setAuth({});
        window.addEventListener("hms:session-expired", onExpired);
        return () => window.removeEventListener("hms:session-expired", onExpired);
    }, []);

    const setUserFromLogin = useCallback((user: AuthedUser, token: string) => {
        const mode: AuthMode = String(user.role).toLowerCase() === "admin" ? "admin" : "user";
        const next: AuthState = { user, mode, token };
        setAuth(next);
        storage.set(next);
    }, []);

    const logout = useCallback(() => {
        setAuth({});
        storage.clear();
    }, []);

    return (
        <Ctx.Provider value={{ auth, setUserFromLogin, logout }}>
            {children}
        </Ctx.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const ctx = useContext(Ctx);
    if (!ctx) throw new Error("useAuth must be used within AuthProvider");
    return ctx;
};
