import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { OtpAPI } from "../../services/otp.api";

export default function OtpRequest() {
    const nav = useNavigate();
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const sendOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);
        setLoading(true);
        try {
            await OtpAPI.requestOtp(email, "login");
            nav("/otp/verify", { state: { email } });
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to send OTP");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <Card>
                <h1 className="text-2xl font-bold text-wa-dark">OTP Login</h1>
                <p className="text-sm text-gray-500 mt-1">Enter your email to receive an OTP.</p>

                <form onSubmit={sendOtp} className="mt-6 space-y-3">
                    <div>
                        <label className="text-sm text-gray-600">Email</label>
                        <Input value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>

                    {err && <div className="text-sm text-wa-red">{err}</div>}

                    <Button type="submit" disabled={loading || !email}>
                        {loading ? "Sending..." : "Send OTP"}
                    </Button>
                </form>
            </Card>
        </div>
    );
}
