import { http } from "./http";
import type { User } from "../types/user";

export const OtpAPI = {
    /** Always succeeds with the same message, whether or not the email is registered. */
    requestOtp: async (email: string, action: "login" = "login") => {
        const res = await http.post("/email/otp-login", { email, action });
        return res.data as { success: boolean; message: string };
    },

    /** On success the server returns the user and a signed session token. */
    verifyOtp: async (email: string, otp: string) => {
        const res = await http.post("/email/otp-verify", { email, otp });
        return res.data as { success: boolean; message: string; data: User; token: string };
    },
};
