import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import type { JSX } from "react";

/** Auth */
import Login from "../pages/auth/Login";
import OtpRequest from "../pages/auth/OtpRequest";
import OtpVerify from "../pages/auth/OtpVerify";

/** Admin */
import AdminLayout from "../pages/admin/AdminLayout";
import UsersPage from "../pages/admin/UsersPage";
import AdminSettings from "../pages/admin/AdminSettings";
import AdminPatientsPage from "../pages/admin/AdminPatientsPage";
import AdminPaymentMethodsPage from "../pages/admin/AdminPaymentMethodsPage";
import AdminCatalogPage from "../pages/admin/AdminCatalogPage";
import AdminTransactionsPage from "../pages/admin/AdminTransactionsPage";
import AdminWardsPage from "../pages/admin/AdminWardsPage";
import AdminBedsPage from "../pages/admin/AdminBedsPage";
import AdminAdmissionsPage from "../pages/admin/AdminAdmissionsPage";

import AdmissionCarePage  from "../pages/app/AdmissionCarePage";
import AdmissionArchivePage from "../pages/app/AdmissionArchivePage";
import DoctorNotesPage from "../pages/app/DoctorNotesPage";
import  PharmacyManagementPage from "../pages/app/PharmacyManagementPage";
/** User */
import UserLayout from "../pages/user/UserLayout";
import UserDashboard from "../pages/user/UserDashboard";
import PatientsPage from "../pages/app/PatientsPage";
import VisitsPage from "../pages/app/VisitsPage";
import TriagePage from "../pages/app/TriagePage";
import TicketsPage from "../pages/app/TicketsPage";
import BillingRegistrationPage from "../pages/app/BillingRegistrationPage.tsx";
import BillingOrdersPage from "../pages/app/BillingOrdersPage";
import AdmissionsPage from "../pages/app/AdmissionsPage";
import AdmissionChargesPage from "../pages/app/AdmissionChargesPage.tsx";
import InsuranceDeskPage from "../pages/app/InsuranceDeskPage";
import PatientDetailsPage from "../pages/app/PatientDetailsPage.tsx";
import PharmacyPage from "../pages/app/PharmacyManagementPage";
import LabPage from "../pages/app/LabPage.tsx";
import VisitDetailsPage from "../pages/app/VisitDetailsPage.tsx";



// eslint-disable-next-line react-refresh/only-export-components
function AdminGuard({ children }: { children: JSX.Element }) {
    const { auth } = useAuth();

    // UI convenience only: the server re-checks role and token on every request.
    return auth?.token && String(auth?.user?.role).toLowerCase() === "admin"
        ? children
        : <Navigate to="/login" replace />;
}


// eslint-disable-next-line react-refresh/only-export-components
function UserGuard({ children }: { children: JSX.Element }) {
    const { auth } = useAuth();

    // must be logged in
    if (!auth?.token || !auth?.user?.id) return <Navigate to="/login" replace />;

    // admins shouldn't be in user app
    if (String(auth.user.role).toLowerCase() === "admin") return <Navigate to="/admin/users" replace />;

    return children;
}

export const routes = [
    // default
    { path: "/", element: <Navigate to="/login" replace /> },

    // unified login
    { path: "/login", element: <Login /> },

    // keep old admin login route working (redirect)
    { path: "/admin/login", element: <Navigate to="/login" replace /> },

    // OTP flow
    { path: "/otp/login", element: <OtpRequest /> },
    { path: "/otp/verify", element: <OtpVerify /> },

    // admin area
    {
         path: "/admin",
        element: (
            <AdminGuard>
                <AdminLayout />
            </AdminGuard>
        ),
        children: [
            { index: true, element: <Navigate to="/admin/users" replace /> },
            { path: "users", element: <UsersPage /> },
            { path: "settings", element: <AdminSettings /> },
            { path: "patients", element: <AdminPatientsPage /> },
            { path: "payment-methods", element: <AdminPaymentMethodsPage /> },

            { path: "transactions", element: <AdminTransactionsPage /> },

            { path: "admissions", element: <AdminAdmissionsPage /> },





        ],
    },

    // user area
    {
        path: "/app",
        element: (
            <UserGuard>
                <UserLayout />
            </UserGuard>
        ),
        children: [
            { index: true, element: <UserDashboard /> },
            // add next:
            { path: "patients", element: <PatientsPage /> },
            { path: "visits", element: <VisitsPage /> },
            { path: "triage", element: <TriagePage /> },
            { path: "tickets", element: <TicketsPage /> },
            { path: "billing/registration", element: <BillingRegistrationPage /> },
            { path: "billing-orders", element: <BillingOrdersPage /> },
            { path: "admissions", element: <AdmissionsPage /> },
            { path: "admission-billing", element: <AdmissionChargesPage /> },
            { path: "admission-archive", element: <AdmissionArchivePage /> },
            { path: "admissions/:id/care", element: <AdmissionCarePage /> },
            // sidebar link: care needs an admission id, so send people to the list where each patient has an Open button
            { path: "admission-care", element: <Navigate to="/app/admissions" replace /> },
            { path: "doctor-notes", element: <DoctorNotesPage /> },
            {path: "pharmacy", element: <PharmacyManagementPage />},
            { path: "insurance-desk", element: <InsuranceDeskPage /> },
            { path: "patients/:id", element: <PatientDetailsPage /> },
            { path: "catalog", element: <AdminCatalogPage /> },
            { path: "pharmacy", element: <PharmacyPage /> },
            {path: "lab", element: <LabPage />},
            { path: "wards", element: <AdminWardsPage /> },
            { path: "beds", element: <AdminBedsPage /> },
            { path: "patientsData", element: <AdminPatientsPage /> },
            { path: "visits/:id", element: <VisitDetailsPage /> },







            // { path: "queue", element: <QueuePage /> },



            // { path: "patients", element: <PatientsPage /> },
            // { path: "triage", element: <TriagePage /> },
            // { path: "queue", element: <QueuePage /> },
            // { path: "billing", element: <BillingPage /> },
        ],
    },

    // fallback
    { path: "*", element: <Navigate to="/login" replace /> },
];
