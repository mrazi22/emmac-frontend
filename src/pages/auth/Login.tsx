import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { UsersAPI } from "../../services/users.api";
import { useAuth } from "../../contexts/AuthContext";

export default function Login() {
    const nav = useNavigate();
    const { setUserFromLogin } = useAuth();

    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [showPass, setShowPass] = useState(false);

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);
        setLoading(true);

        try {
            const { user, token } = await UsersAPI.login({ identifier, password });

            // ✅ user is already normalized to include permissions: Record<string, boolean>
            setUserFromLogin(
                {
                    id: user.id,
                    role: user.role,
                    username: user.username,
                    email: user.email,
                    permissions: user.permissions,
                },
                token
            );

            if (String(user.role).toLowerCase() === "admin") nav("/admin/users", { replace: true });
            else nav("/app", { replace: true });
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Login failed");
        } finally {
            setLoading(false);
        }

    };

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <Card>
                <div className="mb-5">
                    <div className="text-xs font-semibold tracking-wide text-gray-400 uppercase">
                        ELIZABETH AOKO MEMORIAL MEDICAL CENTER
                    </div>
                    <h1 className="text-2xl font-bold text-wa-dark mt-1">Login</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Sign in to access your dashboard.
                    </p>
                </div>

                <form onSubmit={onSubmit} className="space-y-4">
                    <div>
                        <label className="text-sm text-gray-600">Email or Username</label>
                        <Input
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder="e.g. user@hospital.com or username"
                        />
                    </div>

                    <div>
                        <label className="text-sm text-gray-600">Password</label>
                        <div className="relative">
                            <Input
                                type={showPass ? "text" : "password"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="pr-12"
                                placeholder="Enter password"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPass((s) => !s)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 hover:text-wa-dark"
                            >
                                {showPass ? "Hide" : "Show"}
                            </button>
                        </div>
                    </div>

                    {err && <div className="text-sm text-wa-red">{err}</div>}

                    <div className="flex items-center gap-3 pt-1">
                        <Button
                            type="submit"
                            disabled={loading || !identifier || !password}
                            className="min-w-[120px]"
                        >
                            {loading ? "Signing in..." : "Login"}
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => nav("/otp/login")}
                            className="min-w-[160px]"
                        >
                            Login via OTP
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
