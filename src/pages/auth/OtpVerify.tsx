import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { OtpAPI } from "../../services/otp.api";
import { useAuth } from "../../contexts/AuthContext";

type State = { email: string };

export default function OtpVerify() {
    const nav = useNavigate();
    const loc = useLocation();
    const { setUserFromLogin } = useAuth();

    const state = (loc.state || {}) as Partial<State>;
    const [otp, setOtp] = useState("");
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const verify = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);

        if (!state.email) {
            setErr("Missing email. Please request a code again.");
            return;
        }

        setLoading(true);
        try {
            const res = await OtpAPI.verifyOtp(state.email, otp.trim());

            if (res.success && res.token) {
                const u = res.data;
                setUserFromLogin(
                    {
                        id: u.id,
                        role: u.role,
                        username: u.username,
                        email: u.email,
                        permissions: (u.permissions || {}) as Record<string, boolean>,
                    },
                    res.token
                );
                nav(String(u.role).toLowerCase() === "admin" ? "/admin/users" : "/app", { replace: true });
            } else {
                setErr(res.message || "OTP verification failed");
            }
        } catch (e: any) {
            setErr(e?.response?.data?.message || "OTP verification failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <Card>
                <h1 className="text-2xl font-bold text-wa-dark">Verify OTP</h1>
                <p className="text-sm text-gray-500 mt-1">
                    OTP sent to <span className="font-medium">{state.email || "your email"}</span>
                </p>

                <form onSubmit={verify} className="mt-6 space-y-3">
                    <div>
                        <label className="text-sm text-gray-600">OTP</label>
                        <Input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="e.g. 580718" />
                    </div>

                    {err && <div className="text-sm text-wa-red">{err}</div>}

                    <Button type="submit" disabled={loading || otp.trim().length !== 6}>
                        {loading ? "Verifying..." : "Verify"}
                    </Button>

                    <button
                        type="button"
                        className="text-sm text-wa-green underline mt-2"
                        onClick={() => nav("/otp/login")}
                    >
                        Resend OTP
                    </button>
                </form>
            </Card>
        </div>
    );
}
