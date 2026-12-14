// pages/app/PatientsPage.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";

import {
    PatientsAPI,
    type CreatePatientReq,
    type Patient,
    type PatientInsurance,
} from "../../services/patients.api";

import { useAuth } from "../../contexts/AuthContext";

/* ---------------- helpers ---------------- */

const calcAge = (dobISO: string) => {
    if (!dobISO) return "";
    const dob = new Date(dobISO);
    if (Number.isNaN(dob.getTime())) return "";
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    return String(age);
};

const SEXES = ["Male", "Female"] as const;

/* ---------------- page ---------------- */

export default function PatientsPage() {
    const nav = useNavigate();
    const { auth } = useAuth();

    const perms = auth?.user?.permissions || {};
    const isAdmin = auth?.user?.role === "admin";
    const can = (p: string) => (isAdmin ? true : !!perms[p]);

    const canView = can("patients.registration.view") || can("patients.registration.edit");
    const canCreate = can("patients.registration.edit");
    const canDelete = can("patients.registration.edit");

    const [patients, setPatients] = useState<Patient[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    /* -------- pagination (client-side) -------- */
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    /* -------- register form (ALL fields + initial insurance) -------- */

    const [form, setForm] = useState<
        CreatePatientReq & { insured?: boolean; insurance: PatientInsurance | null }
    >({
        first: "",
        last: "",
        date_of_birth: "",
        sex: "Male",
        national_id: "",
        phone: "",
        address: "",
        emergency_contact: "",
        insured: false,
        insurance: null,
    });

    const age = useMemo(() => calcAge(form.date_of_birth), [form.date_of_birth]);

    /* -------- edit modal -------- */

    const [editOpen, setEditOpen] = useState(false);
    const [editId, setEditId] = useState<string | null>(null);
    const [editSaving, setEditSaving] = useState(false);
    const [editErr, setEditErr] = useState<string | null>(null);

    const [editForm, setEditForm] = useState<
        Partial<CreatePatientReq> & { insured?: boolean; insurance?: PatientInsurance | null }
    >({});

    /* -------- load -------- */

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const data = await PatientsAPI.list();
            const arr = Array.isArray(data) ? data : [];
            setPatients(arr);

            // keep pagination valid after refresh
            setPage(1);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load patients");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (canView) load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canView]);

    /* -------- validation -------- */

    const validateInsurance = (insured: boolean, insurance: PatientInsurance | null | undefined) => {
        if (!insured) return null;

        if (!insurance?.provider) return "Insurance provider is required.";
        if (!insurance?.number) return "Policy number is required.";
        if (!insurance?.category) return "Insurance category is required.";
        if (!insurance?.status) return "Insurance status is required.";

        return null;
    };

    const validatePatientBasics = () => {
        if (!form.first.trim()) return "First name is required.";
        if (!form.last.trim()) return "Last name is required.";
        if (!form.date_of_birth) return "Date of birth is required.";
        if (!form.sex) return "Sex is required.";
        if (!form.national_id.trim()) return "National ID is required.";
        if (!form.phone.trim()) return "Phone is required.";
        if (!form.address.trim()) return "Address is required.";
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-expect-error
        if (!form.emergency_contact.trim()) return "Emergency contact is required.";
        return null;
    };

    /* -------- create patient -------- */

    const onCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);
        setSuccess(null);

        if (!auth?.user?.id) return setErr("Not logged in.");
        if (!canCreate) return setErr("No permission to register patients.");

        const basicErr = validatePatientBasics();
        if (basicErr) return setErr(basicErr);

        const insured = !!form.insured;
        const insErr = validateInsurance(insured, form.insurance);
        if (insErr) return setErr(insErr);

        setSaving(true);
        try {
            const payload: CreatePatientReq = {
                first: form.first.trim(),
                last: form.last.trim(),
                date_of_birth: form.date_of_birth,
                sex: form.sex,
                national_id: form.national_id.trim(),
                phone: form.phone.trim(),
                address: form.address.trim(),
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-expect-error
                emergency_contact: form.emergency_contact.trim(),
                insurance: insured ? form.insurance : null,
            };

            const res = await (PatientsAPI as any).create(payload);
            const created: Patient = res?.data ?? res;

            setSuccess(`Patient created: ${created.first} ${created.last}`);

            setForm({
                first: "",
                last: "",
                date_of_birth: "",
                sex: "Male",
                national_id: "",
                phone: "",
                address: "",
                emergency_contact: "",
                insured: false,
                insurance: null,
            });

            await load();
            nav(`/app/patients/${created.id}`, { replace: true });
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to create patient");
        } finally {
            setSaving(false);
        }
    };

    /* -------- edit -------- */

    const openEdit = (p: Patient) => {
        setEditErr(null);
        setEditId(p.id);

        const ins = (p as any)?.insurance || null;
        const insured = !!ins;

        setEditForm({
            ...(p as any),
            date_of_birth: (p as any)?.date_of_birth?.slice?.(0, 10),
            insured,
            insurance: insured ? ins : null,
        });

        setEditOpen(true);
    };

    const saveEdit = async () => {
        if (!editId) return;

        const insured = !!(editForm as any).insured;
        const insErr = validateInsurance(insured, (editForm as any).insurance);
        if (insErr) return setEditErr(insErr);

        setEditSaving(true);
        try {
            await PatientsAPI.update(
                editId,
                {
                    ...(editForm as any),
                    first: (editForm as any).first?.trim?.() ?? (editForm as any).first,
                    last: (editForm as any).last?.trim?.() ?? (editForm as any).last,
                    national_id: (editForm as any)?.national_id?.trim?.() ?? (editForm as any)?.national_id,
                    phone: (editForm as any)?.phone?.trim?.() ?? (editForm as any)?.phone,
                    address: (editForm as any)?.address?.trim?.() ?? (editForm as any)?.address,
                    emergency_contact:
                        (editForm as any)?.emergency_contact?.trim?.() ?? (editForm as any)?.emergency_contact,
                    insurance: insured ? (editForm as any).insurance : null,
                } as any
            );

            setEditOpen(false);
            await load();
            setSuccess("Patient updated successfully.");
        } catch (e: any) {
            setEditErr(e?.response?.data?.message || "Failed to update patient");
        } finally {
            setEditSaving(false);
        }
    };

    const onDelete = async (p: Patient) => {
        if (!canDelete) return;
        if (!window.confirm(`Delete ${(p as any).first} ${(p as any).last}?`)) return;

        try {
            await PatientsAPI.remove((p as any).id);
            await load();
            setSuccess("Patient deleted.");
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to delete patient");
        }
    };

    if (!canView) return <Card>You don’t have access to view patients.</Card>;

    /* -------- pagination memos -------- */

    const totalPages = useMemo(() => {
        return Math.max(1, Math.ceil((patients?.length || 0) / pageSize));
    }, [patients, pageSize]);

    useEffect(() => {
        setPage((p) => Math.min(p, totalPages));
    }, [totalPages]);

    const pagedPatients = useMemo(() => {
        const start = (page - 1) * pageSize;
        return (patients || []).slice(start, start + pageSize);
    }, [patients, page, pageSize]);

    /* ---------------- render ---------------- */

    const insured = !!form.insured;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-xl font-semibold">Patients</div>
                    <div className="text-xs text-gray-500">Register patients once. Visits are created later.</div>
                </div>
                <Button variant="ghost" onClick={load} disabled={loading}>
                    {loading ? "Refreshing..." : "Refresh"}
                </Button>
            </div>

            {err && <div className="text-sm text-wa-red">{err}</div>}
            {success && <div className="text-sm text-wa-green">{success}</div>}

            {/* ✅ Wider layout: left form, right table (2/3 width) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* -------- register -------- */}
                <div className="lg:col-span-1">
                    <Card>
                        <h2 className="text-lg font-semibold">Register patient</h2>

                        <form onSubmit={onCreate} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Input
                                placeholder="First name"
                                value={form.first}
                                onChange={(e) => setForm((s) => ({ ...s, first: e.target.value }))}
                            />
                            <Input
                                placeholder="Last name"
                                value={form.last}
                                onChange={(e) => setForm((s) => ({ ...s, last: e.target.value }))}
                            />

                            <Input
                                type="date"
                                value={form.date_of_birth}
                                onChange={(e) => setForm((s) => ({ ...s, date_of_birth: e.target.value }))}
                            />
                            <Input placeholder="Age" value={age} disabled />

                            <select
                                className="border rounded-xl px-3 py-2"
                                value={form.sex}
                                onChange={(e) => setForm((s) => ({ ...s, sex: e.target.value as any }))}
                            >
                                {SEXES.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>

                            <Input
                                placeholder="National ID"
                                value={form.national_id}
                                onChange={(e) => setForm((s) => ({ ...s, national_id: e.target.value }))}
                            />

                            <Input
                                placeholder="Phone"
                                value={form.phone}
                                onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
                            />

                            <Input
                                className="md:col-span-2"
                                placeholder="Address"
                                value={form.address}
                                onChange={(e) => setForm((s) => ({ ...s, address: e.target.value }))}
                            />

                            <Input
                                className="md:col-span-2"
                                placeholder="Emergency contact"
                                value={form.emergency_contact ?? ""}
                                onChange={(e) => setForm((s) => ({ ...s, emergency_contact: e.target.value }))}
                            />

                            {/* Insurance toggle */}
                            <div className="md:col-span-2 flex items-center gap-2 mt-2">
                                <input
                                    type="checkbox"
                                    checked={!!form.insured}
                                    onChange={(e) => {
                                        const checked = e.target.checked;
                                        setForm((s) => ({
                                            ...s,
                                            insured: checked,
                                            insurance: checked
                                                ? {
                                                    id: "",
                                                    provider: "SHA",
                                                    number: "",
                                                    category: "outpatient",
                                                    status: "pending",
                                                    required: true,
                                                    checked_at: "",
                                                }
                                                : null,
                                        }));
                                    }}
                                />
                                <div className="text-sm text-gray-700">Insured patient</div>
                            </div>

                            {/* Initial insurance fields (only if insured) */}
                            {insured && (
                                <div className="md:col-span-2 border rounded-xl p-3 bg-gray-50">
                                    <div className="text-sm font-semibold text-gray-800">Initial insurance info</div>
                                    <div className="text-xs text-gray-500 mt-1">
                                        Capture the initial insurance status at registration.
                                    </div>

                                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <Input
                                            placeholder="Provider (e.g. SHA)"
                                            value={(form.insurance as any)?.provider || ""}
                                            onChange={(e) =>
                                                setForm((s) => ({
                                                    ...s,
                                                    insurance: { ...(s.insurance as any), provider: e.target.value },
                                                }))
                                            }
                                        />
                                        <Input
                                            placeholder="Policy number"
                                            value={(form.insurance as any)?.number || ""}
                                            onChange={(e) =>
                                                setForm((s) => ({
                                                    ...s,
                                                    insurance: { ...(s.insurance as any), number: e.target.value },
                                                }))
                                            }
                                        />

                                        <Input
                                            placeholder="Category (e.g. inpatient)"
                                            value={(form.insurance as any)?.category || ""}
                                            onChange={(e) =>
                                                setForm((s) => ({
                                                    ...s,
                                                    insurance: { ...(s.insurance as any), category: e.target.value },
                                                }))
                                            }
                                        />
                                        <Input
                                            placeholder="Status (e.g. approved)"
                                            value={(form.insurance as any)?.status || ""}
                                            onChange={(e) =>
                                                setForm((s) => ({
                                                    ...s,
                                                    insurance: { ...(s.insurance as any), status: e.target.value },
                                                }))
                                            }
                                        />

                                        <Input
                                            placeholder="Checked at (YYYY-MM-DD)"
                                            value={(form.insurance as any)?.checked_at || ""}
                                            onChange={(e) =>
                                                setForm((s) => ({
                                                    ...s,
                                                    insurance: { ...(s.insurance as any), checked_at: e.target.value },
                                                }))
                                            }
                                        />

                                        <div className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={!!(form.insurance as any)?.required}
                                                onChange={(e) =>
                                                    setForm((s) => ({
                                                        ...s,
                                                        insurance: { ...(s.insurance as any), required: e.target.checked },
                                                    }))
                                                }
                                            />
                                            <div className="text-sm text-gray-700">Insurance required</div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="md:col-span-2 flex justify-end">
                                <Button type="submit" disabled={saving}>
                                    {saving ? "Saving..." : "Save Patient"}
                                </Button>
                            </div>
                        </form>
                    </Card>
                </div>

                {/* -------- list (wider) -------- */}
                <div className="lg:col-span-2">
                    <Card>
                        <h2 className="text-lg font-semibold">Patients</h2>

                        <div className="overflow-auto mt-4">
                            {/* ✅ prevent columns from collapsing */}
                            <div className="min-w-[1050px]">
                                <table className="min-w-full text-sm">
                                    <thead className="text-left text-gray-500">
                                    <tr>
                                        <th className="p-2 whitespace-nowrap">Patient No</th>
                                        <th className="p-2 whitespace-nowrap">Name</th>
                                        <th className="p-2 whitespace-nowrap">National ID</th>
                                        <th className="p-2 whitespace-nowrap">Phone</th>
                                        <th className="p-2 whitespace-nowrap">Emergency</th>
                                        <th className="p-2">Insurance</th>
                                        <th className="p-2 whitespace-nowrap">Actions</th>
                                    </tr>
                                    </thead>

                                    <tbody>
                                    {loading && (
                                        <tr>
                                            <td colSpan={7} className="p-4 text-center text-gray-500">
                                                Loading...
                                            </td>
                                        </tr>
                                    )}

                                    {!loading && patients.length === 0 && (
                                        <tr>
                                            <td colSpan={7} className="p-4 text-center text-gray-500">
                                                No patients found.
                                            </td>
                                        </tr>
                                    )}

                                    {!loading &&
                                        pagedPatients.map((p: any) => {
                                            const ins = p?.insurance || null;
                                            const insLabel = ins
                                                ? `${ins.provider || "—"} • ${ins.category || "—"} • ${ins.status || "—"}`
                                                : "—";

                                            return (
                                                <tr key={p.id} className="border-t">
                                                    <td className="p-2 whitespace-nowrap">{p.patient_no || "—"}</td>
                                                    <td className="p-2 whitespace-nowrap">
                                                        {p.first} {p.last}
                                                    </td>
                                                    <td className="p-2 whitespace-nowrap">{p.national_id || "—"}</td>
                                                    <td className="p-2 whitespace-nowrap">{p.phone || "—"}</td>
                                                    <td className="p-2 whitespace-nowrap">{p.emergency_contact || "—"}</td>
                                                    <td className="p-2 break-words">{insLabel}</td>
                                                    <td className="p-2 whitespace-nowrap">
                                                        <div className="flex gap-2">
                                                            <Button variant="secondary" onClick={() => nav(`/app/patients/${p.id}`)}>
                                                                Open
                                                            </Button>
                                                            <Button variant="secondary" onClick={() => openEdit(p)}>
                                                                Edit
                                                            </Button>
                                                            <Button variant="danger" onClick={() => onDelete(p)}>
                                                                Delete
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* ✅ Pagination controls */}
                        {!loading && patients.length > 0 && (
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mt-4">
                                <div className="text-xs text-gray-500">
                                    Showing {(page - 1) * pageSize + 1}-
                                    {Math.min(page * pageSize, patients.length)} of {patients.length}
                                </div>

                                <div className="flex items-center gap-2 flex-wrap">
                                    <select
                                        className="h-9 rounded-xl border border-gray-200 px-3 text-sm bg-white"
                                        value={pageSize}
                                        onChange={(e) => {
                                            setPageSize(Number(e.target.value));
                                            setPage(1);
                                        }}
                                    >
                                        {[10, 20, 50, 100].map((n) => (
                                            <option key={n} value={n}>
                                                {n} / page
                                            </option>
                                        ))}
                                    </select>

                                    <Button variant="ghost" onClick={() => setPage(1)} disabled={page === 1}>
                                        First
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        disabled={page === 1}
                                    >
                                        Prev
                                    </Button>

                                    <div className="text-sm px-2">
                                        Page <b>{page}</b> / {totalPages}
                                    </div>

                                    <Button
                                        variant="ghost"
                                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                        disabled={page >= totalPages}
                                    >
                                        Next
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        onClick={() => setPage(totalPages)}
                                        disabled={page >= totalPages}
                                    >
                                        Last
                                    </Button>
                                </div>
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            {/* -------- edit modal -------- */}
            <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit patient">
                {editErr && <div className="text-sm text-wa-red mb-2">{editErr}</div>}

                <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input
                            placeholder="First name"
                            value={(editForm as any)?.first || ""}
                            onChange={(e) => setEditForm((s) => ({ ...s, first: e.target.value }))}
                        />
                        <Input
                            placeholder="Last name"
                            value={(editForm as any)?.last || ""}
                            onChange={(e) => setEditForm((s) => ({ ...s, last: e.target.value }))}
                        />
                        <Input
                            type="date"
                            value={(editForm as any)?.date_of_birth || ""}
                            onChange={(e) => setEditForm((s) => ({ ...s, date_of_birth: e.target.value }))}
                        />
                        <select
                            className="border rounded-xl px-3 py-2"
                            value={(editForm as any)?.sex || "Male"}
                            onChange={(e) => setEditForm((s) => ({ ...s, sex: e.target.value as any }))}
                        >
                            {SEXES.map((s) => (
                                <option key={s} value={s}>
                                    {s}
                                </option>
                            ))}
                        </select>
                        <Input
                            placeholder="National ID"
                            value={(editForm as any)?.national_id || ""}
                            onChange={(e) => setEditForm((s) => ({ ...s, national_id: e.target.value }))}
                        />
                        <Input
                            placeholder="Phone"
                            value={(editForm as any)?.phone || ""}
                            onChange={(e) => setEditForm((s) => ({ ...s, phone: e.target.value }))}
                        />
                        <Input
                            className="md:col-span-2"
                            placeholder="Address"
                            value={(editForm as any)?.address || ""}
                            onChange={(e) => setEditForm((s) => ({ ...s, address: e.target.value }))}
                        />
                        <Input
                            className="md:col-span-2"
                            placeholder="Emergency contact"
                            value={(editForm as any)?.emergency_contact || ""}
                            onChange={(e) => setEditForm((s) => ({ ...s, emergency_contact: e.target.value }))}
                        />
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={!!(editForm as any)?.insured}
                            onChange={(e) =>
                                setEditForm((s) => ({
                                    ...s,
                                    insured: e.target.checked,
                                    insurance: e.target.checked
                                        ? (s as any).insurance || {
                                        id: "",
                                        provider: "SHA",
                                        number: "",
                                        category: "outpatient",
                                        status: "pending",
                                        required: true,
                                        checked_at: "",
                                    }
                                        : null,
                                }))
                            }
                        />
                        <div className="text-sm text-gray-700">Insured patient</div>
                    </div>

                    {!!(editForm as any)?.insured && (
                        <div className="border rounded-xl p-3 bg-gray-50">
                            <div className="text-sm font-semibold text-gray-800">Insurance</div>
                            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                                <Input
                                    placeholder="Provider"
                                    value={(editForm as any)?.insurance?.provider || ""}
                                    onChange={(e) =>
                                        setEditForm((s) => ({
                                            ...s,
                                            insurance: { ...(s as any).insurance, provider: e.target.value },
                                        }))
                                    }
                                />
                                <Input
                                    placeholder="Policy number"
                                    value={(editForm as any)?.insurance?.number || ""}
                                    onChange={(e) =>
                                        setEditForm((s) => ({
                                            ...s,
                                            insurance: { ...(s as any).insurance, number: e.target.value },
                                        }))
                                    }
                                />
                                <Input
                                    placeholder="Category"
                                    value={(editForm as any)?.insurance?.category || ""}
                                    onChange={(e) =>
                                        setEditForm((s) => ({
                                            ...s,
                                            insurance: { ...(s as any).insurance, category: e.target.value },
                                        }))
                                    }
                                />
                                <Input
                                    placeholder="Status"
                                    value={(editForm as any)?.insurance?.status || ""}
                                    onChange={(e) =>
                                        setEditForm((s) => ({
                                            ...s,
                                            insurance: { ...(s as any).insurance, status: e.target.value },
                                        }))
                                    }
                                />
                                <Input
                                    placeholder="Checked at (YYYY-MM-DD)"
                                    value={(editForm as any)?.insurance?.checked_at || ""}
                                    onChange={(e) =>
                                        setEditForm((s) => ({
                                            ...s,
                                            insurance: { ...(s as any).insurance, checked_at: e.target.value },
                                        }))
                                    }
                                />
                                <div className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={!!(editForm as any)?.insurance?.required}
                                        onChange={(e) =>
                                            setEditForm((s) => ({
                                                ...s,
                                                insurance: { ...(s as any).insurance, required: e.target.checked },
                                            }))
                                        }
                                    />
                                    <div className="text-sm text-gray-700">Insurance required</div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setEditOpen(false)} disabled={editSaving}>
                            Cancel
                        </Button>
                        <Button onClick={saveEdit} disabled={editSaving}>
                            {editSaving ? "Saving..." : "Save changes"}
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
