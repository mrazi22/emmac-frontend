import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import Button from "../../components/ui/Button";

const navItemBase =
    "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition";
const navItemInactive = "text-gray-600 hover:bg-gray-100";
const navItemActive = "bg-green-50 text-wa-dark border border-green-100";

export default function AdminLayout() {
    const { auth, logout } = useAuth();
    const nav = useNavigate();

    const onLogout = () => {
        logout();
        nav("/admin/login", { replace: true });
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="flex min-h-screen">
                {/* Sidebar */}
                <aside className="w-72 bg-white border-r border-gray-200 px-4 py-5 hidden md:flex md:flex-col">
                    <div className="flex items-center gap-3 px-2">
                        <div className="h-10 w-10 rounded-2xl bg-wa-green" />
                        <div>
                            <div className="text-sm font-semibold text-wa-dark">
                                HMS Admin
                            </div>
                            <div className="text-xs text-gray-500">
                                {auth?.user?.username ||
                                    auth?.user?.email ||
                                    "Admin"}
                            </div>
                        </div>
                    </div>

                    {/* Management */}
                    <div className="mt-8">
                        <div className="px-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                            Management
                        </div>

                        <nav className="mt-3 space-y-2">
                            {/* User Management */}
                            <NavLink
                                to="/admin/users"
                                className={({ isActive }) =>
                                    `${navItemBase} ${
                                        isActive
                                            ? navItemActive
                                            : navItemInactive
                                    }`
                                }
                            >
                                <span className="h-2.5 w-2.5 rounded-full bg-wa-green" />
                                User Management
                            </NavLink>





                            <NavLink
                                to="/admin/payment-methods"
                                className={({ isActive }) =>
                                    `${navItemBase} ${isActive ? navItemActive : navItemInactive}`
                                }
                            >
                                <span className="h-2.5 w-2.5 rounded-full bg-wa-green" />
                                Payment Methods
                            </NavLink>




                            <NavLink
                                to="/admin/transactions"
                                className={({ isActive }) =>
                                    `${navItemBase} ${isActive ? navItemActive : navItemInactive}`
                                }
                            >
                                <span className="h-2.5 w-2.5 rounded-full bg-wa-green" />
                                Transactions
                            </NavLink>










                            {/* Settings */}
                            <NavLink
                                to="/admin/settings"
                                className={({ isActive }) =>
                                    `${navItemBase} ${
                                        isActive
                                            ? navItemActive
                                            : navItemInactive
                                    }`
                                }
                            >
                                <span className="h-2.5 w-2.5 rounded-full bg-gray-300" />
                                Settings
                            </NavLink>
                        </nav>
                    </div>

                    <div className="mt-auto pt-6">
                        <Button
                            variant="danger"
                            className="w-full"
                            onClick={onLogout}
                        >
                            Logout
                        </Button>

                        <div className="mt-3 text-[11px] text-gray-400 px-1">
                            Theme: WhatsApp green/red
                        </div>
                    </div>
                </aside>

                {/* Main */}
                <div className="flex-1 flex flex-col">
                    {/* Topbar */}
                    <header className="bg-white border-b border-gray-200 px-4 md:px-8 py-4 flex items-center justify-between">
                        <div>
                            <div className="text-lg font-semibold text-wa-dark">
                                Admin Dashboard
                            </div>
                            <div className="text-xs text-gray-500">
                                Manage hospital configuration & staff access
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="hidden sm:block text-sm text-gray-600">
                                {auth?.user?.email}
                            </div>
                            <Button
                                variant="ghost"
                                onClick={() => nav("/admin/users")}
                            >
                                Users
                            </Button>
                        </div>
                    </header>

                    {/* Page content */}
                    <main className="p-4 md:p-8">
                        <Outlet />
                    </main>
                </div>
            </div>
        </div>
    );
}
