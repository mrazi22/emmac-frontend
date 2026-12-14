// src/pages/app/admissions/components/AdmitForm.tsx
import React, { useMemo, useState } from "react";
import Card from "./Card";
import Button from "./Button";

import { AdmissionsAPI } from "../../services/admissions.api";
import { type Order } from "../../services/orders.api";
import { AdmissionDaysAPI } from "../../services/admission-days.api";
import type { Ward } from "../../services/wards.api";
import type { Bed } from "../../services/beds.api";
import type { ClinicalNote } from "../../services/notes.api";

import InsuranceBadge from "./InsuranceBadge";
import { fullName, pickOrderForVisit } from "../../utils/admissions.helpers";

// ✅ reuse your insurance helper
import { isInsuranceApproved } from "../../utils/billingOrders.helpers";

type Props = {
    canCreate: boolean;
    authUserId?: string;

    wards: Ward[];
    wardId: string;
    setWardId: (v: string) => void;

    availableBedsForWard: Bed[];
    bedId: string;
    setBedId: (v: string) => void;

    notes: ClinicalNote[];
    admissions: any[];

    orders: Order[]; // ✅ add

    loading: boolean;
    onAfterCreated: (msg: string) => Promise<void> | void;
    onError: (msg: string) => void;
};

const norm = (s: any) => String(s || "").trim().toLowerCase();

export default function AdmitForm(props: Props) {
    const {
        canCreate,
        authUserId,
        wards,
        wardId,
        setWardId,
        availableBedsForWard,
        bedId,
        setBedId,
        notes,
        admissions,
        orders,
        loading,
        onAfterCreated,
        onError,
    } = props;

    const [noteId, setNoteId] = useState("");
    const [saving, setSaving] = useState(false);

    const admittedNoteIds = useMemo(
        () => new Set(admissions.map((a: any) => a?.note?.id).filter(Boolean)),
        [admissions]
    );

    const selectedNote = useMemo(
        () => (notes as any[]).find((n: any) => n?.id === noteId) || null,
        [notes, noteId]
    );

    const selectedVisitId = useMemo(() => {
        return selectedNote?.triage?.visit?.id || "";
    }, [selectedNote]);

    const selectedOrder = useMemo(() => {
        if (!selectedVisitId) return null;
        return pickOrderForVisit(Array.isArray(orders) ? orders : [], selectedVisitId) as any;
    }, [orders, selectedVisitId]);

    const insuranceRequired = useMemo(() => {
        return !!selectedOrder?.insurance?.required;
    }, [selectedOrder]);

    const insuranceApproved = useMemo(() => {
        return isInsuranceApproved(selectedOrder);
    }, [selectedOrder]);

    const insurancePreview = useMemo(() => {
        if (!selectedOrder) return { status: "unknown" };
        if (!selectedOrder?.insurance?.required) return { status: "not_required" };
        return {
            provider: selectedOrder?.insurance?.provider || "SHA",
            status: norm(selectedOrder?.insurance?.status) || "pending",
            category: selectedOrder?.insurance?.category || "inpatient",
        };
    }, [selectedOrder]);

    // dropdown options (disable insured-but-not-approved)
    const noteOptions = useMemo(() => {
        const opts = (notes || [])
            .filter((n: any) => {
                const v = n?.triage?.visit;
                const p = v?.patient;
                if (!n?.id || !v?.id || !p?.id) return false;

                if (admittedNoteIds.has(n.id)) return false;

                const visitStatus = norm(v?.status);
                if (visitStatus === "completed") return false;
                if (visitStatus === "admitted") return false;

                return true;
            })
            .map((n: any) => {
                const v = n.triage!.visit!;
                const p = v.patient!;
                const ord = pickOrderForVisit(Array.isArray(orders) ? orders : [], v.id) as any;

                const req = !!ord?.insurance?.required;
                const ok = isInsuranceApproved(ord);

                const labelBase = `${v.visit_number} — ${fullName(p)} • ${p.patient_no || "No#"} • ${v.status || "-"}`;

                const badge = req ? (ok ? "INSURANCE: APPROVED" : "INSURANCE: PENDING") : "CASH";
                return {
                    id: n.id,
                    createdAt: n.created_at || n.updated_at || "",
                    disabled: req && !ok, // ✅ gate here
                    label: `${labelBase} • ${badge}`,
                };
            });

        opts.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        return opts;
    }, [notes, admittedNoteIds, orders]);

    const canSubmit = useMemo(() => {
        if (!canCreate || loading || saving) return false;
        if (!noteId || !wardId || !bedId) return false;
        if (!selectedVisitId) return false;

        // ✅ enforce: if insured -> must be approved
        if (insuranceRequired && !insuranceApproved) return false;

        return true;
    }, [
        canCreate,
        loading,
        saving,
        noteId,
        wardId,
        bedId,
        selectedVisitId,
        insuranceRequired,
        insuranceApproved,
    ]);

    const createAdmission = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!authUserId) return onError("Not logged in.");
        if (!canCreate) return onError("You don’t have access to admit patients.");
        if (!noteId) return onError("Select a note / visit to admit.");
        if (!wardId) return onError("Select a ward.");
        if (!bedId) return onError("Select an available bed.");

        const sn: any = (notes as any[]).find((n: any) => n?.id === noteId);
        const visitId = sn?.triage?.visit?.id;
        if (!visitId) return onError("Selected note has no visit linked.");

        const visitStatus = norm(sn?.triage?.visit?.status);
        if (visitStatus === "completed") return onError("This visit is completed and cannot be admitted.");

        // ✅ find doctor order for visit (already required by your flow)
        const existing = pickOrderForVisit(Array.isArray(orders) ? orders : [], visitId) as any;

        if (!existing?.id) return onError("No doctor order found for this visit.");

        // ✅ HARD GATE: insurance must be approved
        if (existing?.insurance?.required && !isInsuranceApproved(existing)) {
            return onError("Insurance is not approved yet. Approve insurance first before admitting.");
        }

        // ✅ derive admission insurance from ORDER insurance (not patient profile)
        const admissionInsurance = existing?.insurance?.required
            ? {
                required: true,
                provider: String(existing?.insurance?.provider || "SHA"),
                category: "inpatient",
                status: String(existing?.insurance?.status || "pending"),
            }
            : { required: false, status: "not_required" };

        setSaving(true);
        try {
            // if you prefer fresh list, keep your old OrdersAPI.list() call,
            // but you already have `orders` loaded, so we can avoid extra network calls.

            const a = await AdmissionsAPI.create({
                note: noteId,
                ward: wardId,
                bed: bedId,
                created_by: authUserId,
                order: existing.id,
                insurance: admissionInsurance,
            });

            try {
                await AdmissionDaysAPI.getOrCreateToday({
                    admission: (a as any).id,
                    created_by: authUserId,
                } as any);
            } catch {}

            const vno = (a as any)?.note?.triage?.visit?.visit_number || "-";
            const bedNo = (a as any)?.bed?.number || "-";

            setNoteId("");
            await onAfterCreated(`Admission created: ${vno} → Bed ${bedNo}`);
        } catch (e: any) {
            onError(e?.response?.data?.message || e?.message || "Failed to admit patient");
        } finally {
            setSaving(false);
        }
    };

    return (
        <Card>
            <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Admit a patient</h2>
                {!canCreate && <span className="text-xs text-gray-400">Read-only</span>}
            </div>

            <form onSubmit={createAdmission} className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-3">
                    <label className="text-xs text-gray-600">Note / Visit</label>
                    <select
                        className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm bg-white"
                        value={noteId}
                        onChange={(e) => setNoteId(e.target.value)}
                        disabled={!canCreate || loading || saving}
                    >
                        <option value="">Select note (visit)</option>
                        {noteOptions.map((o) => (
                            <option key={o.id} value={o.id} disabled={o.disabled}>
                                {o.label}
                            </option>
                        ))}
                    </select>

                    <div className="text-[11px] text-gray-400 mt-1">
                        Visits with <b>INSURANCE: PENDING</b> are disabled until approved.
                    </div>
                </div>

                <div>
                    <label className="text-xs text-gray-600">Ward</label>
                    <select
                        className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm bg-white"
                        value={wardId}
                        onChange={(e) => setWardId(e.target.value)}
                        disabled={!canCreate || loading || saving}
                    >
                        <option value="">Select ward</option>
                        {wards.map((w) => (
                            <option key={w.id} value={w.id}>
                                {w.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="text-xs text-gray-600">Bed (Available)</label>
                    <select
                        className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm bg-white"
                        value={bedId}
                        onChange={(e) => setBedId(e.target.value)}
                        disabled={!canCreate || loading || saving}
                    >
                        <option value="">Select bed</option>
                        {availableBedsForWard.map((b: any) => (
                            <option key={b.id} value={b.id}>
                                {b.number} — {b.status}
                            </option>
                        ))}
                    </select>
                </div>

                <Card className="md:col-span-3">
                    <div className="text-sm font-semibold">Payment / Insurance</div>

                    {!noteId ? (
                        <div className="mt-2 text-xs text-gray-500">Select a note to preview insurance.</div>
                    ) : (
                        <div className="mt-2">
                            <InsuranceBadge insurance={insurancePreview as any} />
                            {insuranceRequired && !insuranceApproved && (
                                <div className="text-xs text-wa-red mt-1">
                                    Insurance is pending. Approve insurance first before admitting.
                                </div>
                            )}
                            {!insuranceRequired && (
                                <div className="text-xs text-gray-500 mt-1">Cash / M-Pesa admission.</div>
                            )}
                        </div>
                    )}
                </Card>

                <div className="md:col-span-3 flex items-center gap-3">
                    <Button type="submit" disabled={!canSubmit}>
                        {saving ? "Admitting..." : "Admit patient"}
                    </Button>
                    <span className="text-xs text-gray-500">
            Only beds with status <b>Available</b> are selectable.
          </span>
                </div>
            </form>
        </Card>
    );
}
