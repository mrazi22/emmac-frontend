import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import Button from "../../components/ui/Button";

type NavItem = {
    label: string;
    to: string;
    perm?: string; // permission key required
};

export default function UserLayout() {
    const { auth, logout } = useAuth();
    const nav = useNavigate();

    const perms = auth?.user?.permissions || {};
    const can = (p?: string) => (p ? !!perms[p] : true);

    const items: NavItem[] = [
        { label: "Dashboard", to: "/app", perm: undefined },
        { label: "Patient Registration", to: "/app/patients", perm: "patients.registration.view" },
        { label: "Visits", to: "/app/visits", perm: "visits.view" },
        { label: "Triage", to: "/app/triage", perm: "triage.view" },
        { label: "Admissions", to: "/app/admissions", perm: "admissions.view" },
        { label: "Admission Billing", to: "/app/admission-billing", perm: "billing.orders.view" },
        { label: "Tickets", to: "/app/tickets", perm: "tickets.view" },
        { label: "Billing (Reg Fee)", to: "/app/billing/registration", perm: "billing.registration_fee.view" },
        { label: "Billing (Orders)", to: "/app/billing-orders", perm: "billing.orders.view" },
        { label: "Admission Care", to: "/app/admission-care", perm: "admissions.charges.view" },
        { label: "Admission Archive", to: "/app/admission-archive", perm: "admissions.charges.view" },
        {label: "Doctor Notes", to: "/app/doctor-notes", perm: "notes.view"},
        { label: "Pharmacy", to: "/app/pharmacy", perm: "pharmacy.manage.view" },
        { label: "Insurance Desk", to: "/app/insurance-desk", perm: "insurance.desk.view" },
        { label: "catalog", to: "/app/catalog", perm: "insurance.desk.view" },
        { label: "Lab", to: "/app/lab", perm: "insurance.desk.view" },
        { label: "wards", to: "/app/wards", perm: "insurance.desk.view" },
        { label: "beds", to: "/app/beds", perm: "insurance.desk.view" },
        { label: "patientsData", to: "/app/patientsData", perm: "insurance.desk.view" }







    ];

    const onLogout = () => {
        logout();
        nav("/login", { replace: true });
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="flex min-h-screen">
                <aside className="w-72 bg-white border-r border-gray-200 px-4 py-5 hidden md:flex md:flex-col">
                    {/* ✅ More visible branding */}
                    <div className="px-2">
                        <div className="flex items-center gap-3">
                            {/* Logo mark */}
                            <div className="h-12 w-12 rounded-2xl bg-wa-green shadow-sm" />
                            <div className="leading-tight">
                                <div className="text-[18px] font-extrabold tracking-wide text-wa-dark">
                                    EAM CARE
                                </div>
                                <div className="text-xs text-gray-500">
                                    Hospital Information System
                                </div>
                            </div>
                        </div>

                        {/* User identity */}
                        <div className="mt-3 rounded-xl bg-gray-50 border border-gray-100 px-3 py-2">
                            <div className="text-[11px] uppercase tracking-wide text-gray-400">
                                Signed in as
                            </div>
                            <div className="text-sm font-semibold text-gray-700 truncate">
                                {auth?.user?.username || auth?.user?.email}
                            </div>
                        </div>
                    </div>

                    <nav className="mt-6 space-y-2">
                        {items.map((it) => {
                            const enabled = can(it.perm);

                            const base =
                                "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition border";
                            const active = "bg-green-50 text-wa-dark border-green-100";
                            const inactive = "text-gray-600 border-transparent hover:bg-gray-100";
                            const disabled =
                                "text-gray-300 border-transparent bg-gray-50 cursor-not-allowed";

                            if (!enabled) {
                                return (
                                    <div key={it.to} className={`${base} ${disabled}`}>
                                        <span>{it.label}</span>
                                        <span className="text-[10px] text-gray-300">No access</span>
                                    </div>
                                );
                            }


                            return (
                                <NavLink
                                    key={it.to}
                                    to={it.to}
                                    className={({ isActive }) =>
                                        `${base} ${isActive ? active : inactive}`
                                    }
                                >
                                    <span>{it.label}</span>

                                </NavLink>
                            );
                        })}
                    </nav>

                    <div className="mt-auto pt-6">
                        <Button variant="danger" className="w-full" onClick={onLogout}>
                            Logout
                        </Button>
                    </div>
                </aside>

                <div className="flex-1 flex flex-col">
                    <header className="bg-white border-b border-gray-200 px-4 md:px-8 py-4 flex items-center justify-between">
                        <div>
                            <div className="text-lg font-semibold text-wa-dark">Dashboard</div>
                            <div className="text-xs text-gray-500">
                                Access is controlled by your permissions.
                            </div>
                        </div>
                    </header>

                    <main className="p-4 md:p-8">
                        <Outlet />
                    </main>
                </div>
            </div>
        </div>
    );
}
