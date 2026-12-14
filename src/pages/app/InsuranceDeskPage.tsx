// src/pages/app/insurance/InsuranceDeskPage.tsx
import { useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useAuth } from "../../contexts/AuthContext";

import { InsuranceDeskAPI } from "../../services/insuranceDesk.api";
import { AdmissionsAPI } from "../../services/admissions.api";
import { InvoicesAPI, type Invoice } from "../../services/invoices.api";

import InsuranceDeskTabs from "../../components/ui/InsuranceDeskTabs";
import EncountersTable from "../../components/ui/EncountersTable";
import ClaimsTable from "../../components/ui/ClaimsTable";
import VerifyInsuranceModal from "../../components/ui/VerifyInsuranceModal";

import { useInsuranceDeskData } from "../../hooks/useInsuranceDeskData";
import { useInsuranceDeskRows } from "../../hooks/useInsuranceDeskRows";
import { useEncounterDetails } from "../../hooks/useEncounterDetails";

import type { EncounterRow, TabKey } from "../../utils/insurance.helpers";

export default function InsuranceDeskPage() {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};

    const canView = !!perms["insurance.desk.view"];
    const canVerify = !!perms["insurance.desk.verify"];
    const canClaim = !!perms["insurance.desk.claim"];

    const [tab, setTab] = useState<TabKey>("PENDING");
    const [q, setQ] = useState("");

    // modal state
    const [open, setOpen] = useState(false);
    const [activeRow, setActiveRow] = useState<EncounterRow | null>(null);
    const [approvedAmount, setApprovedAmount] = useState<number>(0);
    const [busy, setBusy] = useState(false);

    const { loading, err, setErr, orders, admissions, invoices, loadAll } = useInsuranceDeskData(canView);

    const { ordersByVisit, pendingRows, approvedRows, rejectedRows, claimedRows } = useInsuranceDeskRows(
        orders,
        admissions,
        invoices
    );

    /* ---------------- helpers: status + claimed guards ---------------- */

    const lower = (v: any) => String(v ?? "").toLowerCase();

    // Try row.status first; if not reliable, safely derive from embedded objects.
    const getRowStatus = (r?: EncounterRow | null) => {
        if (!r) return "";
        if ((r as any)?.status) return lower((r as any).status);

        if (r.kind === "ORDER") {
            return lower((r as any)?.order?.insurance?.status || (r as any)?.insurance?.status);
        }

        return lower((r as any)?.admission?.insurance?.status || (r as any)?.insurance?.status);
    };

    const isClaimedRow = (r?: EncounterRow | null) => getRowStatus(r) === "claimed";

    /* ---------------- tab data ---------------- */

    const dataForTab = useMemo(() => {
        if (tab === "PENDING") return pendingRows;
        if (tab === "APPROVED") return approvedRows;
        if (tab === "REJECTED") return rejectedRows;
        if (tab === "CLAIMED") return claimedRows;
        return [];
    }, [tab, pendingRows, approvedRows, rejectedRows, claimedRows]);

    const filteredRows = useMemo(() => {
        if (tab === "CLAIMS") return [];
        const s = q.trim().toLowerCase();
        if (!s) return dataForTab;

        return dataForTab.filter((r) => {
            const label = r.patientLabel.toLowerCase();
            const pno = String(r.patientNo || "").toLowerCase();

            if (r.kind === "ORDER") {
                const v = r.order.visit?.visit_number || "";
                return label.includes(s) || pno.includes(s) || v.toLowerCase().includes(s);
            }

            const aid = r.admission.id;
            return label.includes(s) || pno.includes(s) || aid.toLowerCase().includes(s);
        });
    }, [tab, dataForTab, q]);

    const shaClaimInvoices = useMemo(() => {
        const list = invoices.filter((inv) => String((inv as any)?.payer || "").toUpperCase() === "SHA");
        const s = q.trim().toLowerCase();
        if (!s) return list.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

        return list
            .filter((inv) => {
                const v = inv?.order?.visit?.visit_number || "";
                const ino = inv.invoice_no || "";
                const oid = inv.order?.id || "";
                return v.toLowerCase().includes(s) || ino.toLowerCase().includes(s) || oid.toLowerCase().includes(s);
            })
            .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    }, [invoices, q]);

    const { encounterOrders, encounterItems, encounterGrandTotal } = useEncounterDetails(activeRow, ordersByVisit);

    /* ---------------- modal open/close ---------------- */

    const openReviewModal = (row: EncounterRow) => {
        // ✅ Guard: don’t open editable modal for CLAIMED
        if (isClaimedRow(row)) {
            setErr("This encounter is already CLAIMED. It can’t be approved/rejected.");
            return;
        }

        setActiveRow(row);
        setOpen(true);
        setErr(null);

        // ✅ preload approved (order/admission)
        const preload =
            Number((row as any)?.approved || 0) ||
            (row.kind === "ADMISSION"
                ? Number((row as any)?.admission?.insurance?.amounts?.approved || 0)
                : Number((row as any)?.order?.insurance?.amounts?.approved || 0));

        setApprovedAmount(preload);
    };

    const closeModal = () => {
        setOpen(false);
        setActiveRow(null);
        setApprovedAmount(0);
        setBusy(false);
    };

    /* ---------------- backend helpers ---------------- */

    const setAdmissionInsurance = async (
        id: string,
        insurance: {
            status: "approved" | "rejected" | "claimed";
            checked_at?: string;
            amounts?: { total?: number; approved?: number; patient_balance?: number };
        }
    ) => {
        await AdmissionsAPI.updateInsurance(id, {
            insurance: {
                status: insurance.status,
                checked_at: insurance.checked_at || new Date().toISOString(),
                ...(insurance.amounts ? { amounts: insurance.amounts } : {}),
            } as any,
        } as any);
    };

    /* ---------------- actions ---------------- */

    const approve = async () => {
        if (!activeRow) return;
        if (!canVerify) return setErr("You don’t have permission to verify insurance.");
        if (!auth?.user?.id) return setErr("Not logged in.");

        // ✅ block claimed
        if (isClaimedRow(activeRow)) {
            return setErr("This encounter is already CLAIMED and cannot be approved.");
        }

        setBusy(true);
        setErr(null);

        try {
            const total = encounterGrandTotal || activeRow.total || 0;
            const approved = Math.max(0, Number(approvedAmount || 0));
            const clamped = Math.min(approved, total);

            if (activeRow.kind === "ORDER") {
                // ✅ FIX BUG #1: correct payload key for backend
                await InsuranceDeskAPI.verifyOrderInsurance(activeRow.id, {
                    status: "approved",
                    insurance_approved_amount: clamped,
                });
            } else {
                await setAdmissionInsurance(activeRow.id, {
                    status: "approved",
                    checked_at: new Date().toISOString(),
                    amounts: {
                        total,
                        approved: clamped,
                        patient_balance: Math.max(0, total - clamped),
                    },
                });
            }

            await loadAll();
            closeModal();
            setTab("APPROVED");
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to approve insurance.");
        } finally {
            setBusy(false);
        }
    };

    const reject = async () => {
        if (!activeRow) return;
        if (!canVerify) return setErr("You don’t have permission to verify insurance.");

        // ✅ block claimed
        if (isClaimedRow(activeRow)) {
            return setErr("This encounter is already CLAIMED and cannot be rejected.");
        }

        setBusy(true);
        setErr(null);

        try {
            if (activeRow.kind === "ORDER") {
                // ✅ keep amounts consistent
                await InsuranceDeskAPI.verifyOrderInsurance(activeRow.id, {
                    status: "rejected",
                    insurance_approved_amount: 0,
                });
            } else {
                await setAdmissionInsurance(activeRow.id, {
                    status: "rejected",
                    checked_at: new Date().toISOString(),
                });
            }

            await loadAll();
            closeModal();
            setTab("REJECTED");
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to reject insurance.");
        } finally {
            setBusy(false);
        }
    };

    const markClaimedEncounter = async (row: EncounterRow) => {
        if (!canClaim) return setErr("You don’t have permission to mark claimed.");

        // ✅ prevent double-claim
        if (isClaimedRow(row)) {
            return setErr("This encounter is already CLAIMED.");
        }

        setBusy(true);
        setErr(null);

        try {
            if (row.kind === "ORDER") {
                await InsuranceDeskAPI.verifyOrderInsurance(row.id, { status: "claimed" });
            } else {
                await setAdmissionInsurance(row.id, {
                    status: "claimed",
                    checked_at: new Date().toISOString(),
                });
            }

            await loadAll();
            setTab("CLAIMED");
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to mark claimed.");
        } finally {
            setBusy(false);
        }
    };

    const createSplitInvoices = async (orderId: string) => {
        if (!auth?.user?.id) return setErr("Not logged in.");
        setBusy(true);
        setErr(null);

        try {
            await InsuranceDeskAPI.createSplitInvoices(orderId, auth.user.id);
            await loadAll();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to create split invoices.");
        } finally {
            setBusy(false);
        }
    };

    const submitClaim = async (inv: Invoice) => {
        if (!canClaim) return setErr("You don’t have permission to submit claims.");

        setBusy(true);
        setErr(null);

        try {
            const orderId = (inv as any)?.order?.id;

            // ✅ prevent re-claim
            // (submitClaim is on invoices, but if order already claimed don’t spam)
            // NOTE: we don’t always have the encounter row here, so we just try and let backend validate.
            if (orderId) {
                await InsuranceDeskAPI.verifyOrderInsurance(orderId, { status: "claimed" });
            }

            await InvoicesAPI.update(inv.id, { status: "Submitted" as any });
            await loadAll();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to submit claim.");
        } finally {
            setBusy(false);
        }
    };

    if (!canView) return <Card>You don’t have access to Insurance Desk.</Card>;

    return (
        <div className="space-y-6">
            <Card>
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="text-lg font-semibold text-gray-800">Insurance Desk</div>
                        <div className="text-xs text-gray-500">
                            Verify insured encounters (Orders + Admissions), create split invoices, submit SHA claims.
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Input
                            placeholder="Search patient/visit/invoice..."
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                        />
                        <Button variant="ghost" onClick={loadAll} disabled={loading || busy}>
                            Refresh
                        </Button>
                    </div>
                </div>

                <InsuranceDeskTabs tab={tab} setTab={setTab} />

                {err && <div className="mt-3 text-sm text-wa-red">{err}</div>}

                {tab !== "CLAIMS" ? (
                    <EncountersTable
                        tab={tab}
                        loading={loading}
                        busy={busy}
                        canVerify={canVerify}
                        canClaim={canClaim}
                        rows={filteredRows}
                        onReview={(row) => {
                            // ✅ UI guard: block modal for claimed rows
                            if (isClaimedRow(row)) {
                                setErr("This encounter is already CLAIMED. It can’t be approved/rejected.");
                                return;
                            }
                            openReviewModal(row);
                        }}
                        onCreateSplitInvoices={createSplitInvoices}
                        onMarkClaimed={(row) => {
                            // ✅ UI guard: prevent double claim
                            if (isClaimedRow(row)) {
                                setErr("This encounter is already CLAIMED.");
                                return;
                            }
                            return markClaimedEncounter(row);
                        }}
                    />
                ) : (
                    <ClaimsTable loading={loading} busy={busy} invoices={shaClaimInvoices} onSubmitClaim={submitClaim} />
                )}
            </Card>

            <VerifyInsuranceModal
                open={open}
                onClose={closeModal}
                err={err}
                activeRow={activeRow}
                encounterGrandTotal={encounterGrandTotal || activeRow?.total || 0}
                encounterOrdersCount={encounterOrders.length}
                encounterItems={encounterItems}
                approvedAmount={approvedAmount}
                setApprovedAmount={setApprovedAmount}
                busy={busy}
                canVerify={canVerify}
                canClaim={canClaim}
                onApprove={approve}
                onReject={reject}
                onMarkClaimed={async () => {
                    if (!activeRow) return;

                    // ✅ block claim if already claimed
                    if (isClaimedRow(activeRow)) {
                        setErr("This encounter is already CLAIMED.");
                        return;
                    }

                    await markClaimedEncounter(activeRow);
                    closeModal();
                }}
                tab={tab}
            />
        </div>
    );
}
