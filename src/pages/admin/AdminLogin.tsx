import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { UsersAPI } from "../../services/users.api";
import { useAuth } from "../../contexts/AuthContext";

export default function AdminLogin() {
    const nav = useNavigate();
    const { setUserFromLogin } = useAuth();

    const [identifier, setIdentifier] = useState(""); // email or username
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

            nav("/admin/users");
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Login failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <Card>
                <h1 className="text-2xl font-bold text-wa-dark">Admin Login</h1>
                <p className="text-sm text-gray-500 mt-1">
                    Login to manage users and access.
                </p>

                <form onSubmit={onSubmit} className="mt-6 space-y-4">
                    <div>
                        <label className="text-sm text-gray-600">Email or Username</label>
                        <Input
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder="e.g. admin@hospital.com or admin01"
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
                                aria-label={showPass ? "Hide password" : "Show password"}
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

                        <button
                            type="button"
                            className="text-sm text-wa-green underline hover:text-wa-dark"
                            onClick={() => nav("/otp/login")}
                        >
                            User login via OTP
                        </button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
