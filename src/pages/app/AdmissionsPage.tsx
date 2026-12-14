// src/pages/app/admissions/AdmissionsPage.tsx
import { useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { useAuth } from "../../contexts/AuthContext";
import { useNavigate } from "react-router-dom"; // ✅ add

import { AdmissionsAPI, type Admission } from "../../services/admissions.api";

import AdmitForm from "../../components/ui/AdmitForm";
import CurrentAdmissionsTable from "../../components/ui/CurrentAdmissionsTable";
import ArchivedAdmissionsTable from "../../components/ui/ArchivedAdmissionsTable";
import AdmissionDetailsModal from "../../components/ui/AdmissionDetailsModal";

import { useAdmissionsData } from "../../hooks/useAdmissionsData.ts";
import { useAdmissionDetails } from "../../hooks//useAdmissionDetails";
import { filterAdmissions, isDischarged } from "../../utils/admissions.helpers.ts";

export default function AdmissionsPage() {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};
    const isAdmin = auth?.user?.role === "admin";
    const can = (p?: string) => (isAdmin ? true : p ? !!perms[p] : true);

    const canView = can("admissions.view");
    const canCreate = can("admissions.create");
    const canDischarge = can("admissions.discharge");

    const navigate = useNavigate(); // ✅ add

    const goCare = (a: Admission) => {
        if (!a?.id) return;
        navigate(`/app/admissions/${a.id}/care`);
    }; // ✅ add

    const {
        wards,
        notes,
        admissions,
        wardId,
        setWardId,
        bedId,
        orders,
        setBedId,
        availableBedsForWard,
        currentAdmissions,
        archivedAdmissions,
        loading,
        err,
        success,
        setErr,
        setSuccess,
        load,
    } = useAdmissionsData(canView);

    const details = useAdmissionDetails(notes);

    const [q, setQ] = useState("");
    const [qArchived, setQArchived] = useState("");

    const [open, setOpen] = useState(false);
    const [active, setActive] = useState<Admission | null>(null);
    const [dischargingId, setDischargingId] = useState<string | null>(null);

    const filteredCurrent = useMemo(
        () => filterAdmissions(currentAdmissions, q),
        [currentAdmissions, q]
    );
    const filteredArchived = useMemo(
        () => filterAdmissions(archivedAdmissions, qArchived),
        [archivedAdmissions, qArchived]
    );

    const openAdmission = (a: Admission) => {
        setActive(a);
        setOpen(true);

        const visitId =
            (a as any)?.note?.triage?.visit?.id ||
            (a as any)?.order?.visit?.id || // fallback
            "";

        details.clear();

        if (visitId) {
            // ✅ orders by visit endpoint
            details.loadOrdersByVisit(visitId);

            // notes still by visit
            details.loadAllNotesForVisit(visitId, a);
        }
    };

    const dischargeAdmission = async (a: Admission) => {
        if (!canDischarge) return setErr("You don’t have permission to discharge.");
        if (!a?.id) return;

        setErr(null);
        setSuccess(null);
        setDischargingId(a.id);

        try {
            await AdmissionsAPI.discharge(a.id);
            setSuccess("Patient discharged successfully.");
            setOpen(false);
            setActive(null);
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to discharge patient");
        } finally {
            setDischargingId(null);
        }
    };

    if (!canView) {
        return (
            <Card>
                <div className="text-sm text-gray-600">You don’t have access to Admissions.</div>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <div className="text-xl font-semibold text-wa-dark">Admissions</div>
                    <div className="text-xs text-gray-500">Admit patients into wards/beds.</div>
                </div>
                <Button variant="ghost" onClick={load} disabled={loading}>
                    {loading ? "Refreshing..." : "Refresh"}
                </Button>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}
            {success && <div className="text-sm text-wa-green">{success}</div>}

            <AdmitForm
                canCreate={canCreate}
                authUserId={auth?.user?.id}
                wards={wards}
                wardId={wardId}
                setWardId={setWardId}
                availableBedsForWard={availableBedsForWard as any}
                bedId={bedId}
                setBedId={setBedId}
                notes={notes}
                orders={orders}
                admissions={admissions as any}
                loading={loading}
                onAfterCreated={async (msg) => {
                    setSuccess(msg);
                    setErr(null);
                    await load();
                }}
                onError={(msg) => {
                    setErr(msg);
                    setSuccess(null);
                }}
            />

            <CurrentAdmissionsTable
                loading={loading}
                q={q}
                setQ={setQ}
                rows={filteredCurrent}
                canDischarge={canDischarge}
                dischargingId={dischargingId}
                onOpen={openAdmission}
                onDischarge={dischargeAdmission}
                onCare={goCare} // ✅ add this
            />

            <ArchivedAdmissionsTable
                loading={loading}
                q={qArchived}
                setQ={setQArchived}
                rows={filteredArchived}
                onOpen={openAdmission}
            />

            <AdmissionDetailsModal
                open={open}
                onClose={() => setOpen(false)}
                active={active}
                canDischarge={canDischarge && !!active && !isDischarged(active)}
                dischargingId={dischargingId}
                onDischarge={dischargeAdmission}
                loadingNotes={details.loadingNotes}
                orders={details.orders}
                ordersLoading={details.ordersLoading}
                doctorNotes={details.doctorNotes}
                nursingNotes={details.nursingNotes}
            />
        </div>
    );
}
