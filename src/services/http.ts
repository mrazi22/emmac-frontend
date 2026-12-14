import axios from "axios";
import { storage } from "../utils/storage";

export const http = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:2000/api/v1",
    headers: { "Content-Type": "application/json" },
});

// Send the signed token with every request.
http.interceptors.request.use((config) => {
    const token = storage.token();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// If the server rejects the token (expired, revoked, account deactivated), sign the user out.
http.interceptors.response.use(
    (res) => res,
    (error) => {
        const url: string = error?.config?.url || "";
        const isLoginCall = url.includes("/users/login") || url.includes("/email/otp");
        if (error?.response?.status === 401 && !isLoginCall && storage.token()) {
            storage.clear();
            window.dispatchEvent(new Event("hms:session-expired"));
        }
        return Promise.reject(error);
    }
);
