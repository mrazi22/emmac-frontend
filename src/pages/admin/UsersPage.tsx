import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { UsersAPI, type CreateUserReq } from "../../services/users.api";
import type { User } from "../../types/user";

// ✅ permissions
import PermissionsPicker from "../../components/admin/PermissionsPicker";
import type { PermissionKey } from "../../constants/permissions";

type PermissionsMap = Partial<Record<PermissionKey, boolean>>;

export default function UsersPage() {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    /** CREATE FORM */
    const [form, setForm] = useState<CreateUserReq>({
        username: "",
        first: "",
        last: "",
        email: "",
        phone: "",
        role: "user",
        password: "",
    });

    const [permissions, setPermissions] = useState<PermissionsMap>({});

    /** EDIT MODAL */
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [editForm, setEditForm] = useState({
        first: "",
        last: "",
        username: "",
        email: "",
        phone: "",
        role: "user",
        active: true,
    });
    const [editPerms, setEditPerms] = useState<PermissionsMap>({});

    // ✅ role-based presets (UPDATED with Tickets)
    const presets: Record<string, PermissionsMap> = useMemo(
        () => ({
            receptionist: {
                "patients.registration.view": true,
                "patients.registration.edit": true,

                "visits.view": true,
                "visits.create": true,

                "triage.view": true,

                "billing.registration_fee.view": true,
                "billing.registration_fee.collect": true,

                "queue.view": true,

                // ✅ Tickets
                "tickets.view": true,
                "tickets.create": true,
            },

            nurse: {
                "patients.registration.view": true,

                "visits.view": true,

                "triage.view": true,
                "triage.edit": true,

                "queue.view": true,

                // ✅ Tickets
                "tickets.view": true,
                "tickets.create": true,
            },

            doctor: {
                "patients.registration.view": true,

                "visits.view": true,
                "visits.update": true,

                "triage.view": true,

                "queue.view": true,
                "queue.manage": true,

                // ✅ Tickets
                "tickets.view": true,
                "tickets.update": true, // can move ticket queued -> started -> completed
            },
        }),
        []
    );

    /** helpers */
    const normalizePerms = (raw: unknown): PermissionsMap => {
        if (!raw || typeof raw !== "object") return {};
        const obj = raw as Record<string, unknown>;
        const out: PermissionsMap = {};
        for (const [k, v] of Object.entries(obj)) {
            out[k as PermissionKey] = v === true;
        }
        return out;
    };

    const load = async () => {
        setErr(null);
        setLoading(true);
        try {
            const list = await UsersAPI.list();
            setUsers(list);
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to load users");
            setUsers([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    /** CREATE */
    const onRoleChangeCreate = (roleRaw: string) => {
        const role = roleRaw.trim();
        setForm((prev) => ({ ...prev, role }));

        const key = role.toLowerCase();
        if (presets[key]) setPermissions(presets[key]);
    };

    const createUser = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);

        try {
            await UsersAPI.create({
                ...form,
                permissions: permissions as Record<string, boolean>,
            });

            setForm({
                username: "",
                first: "",
                last: "",
                email: "",
                phone: "",
                role: "user",
                password: "",
            });
            setPermissions({});

            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to create user");
        }
    };

    /** ACTIVE TOGGLE */
    const toggleActive = async (u: User) => {
        setErr(null);
        try {
            await UsersAPI.update(u.id, { active: !u.active });
            await load();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to update user");
        }
    };

    /** EDIT */
    const openEdit = (u: User) => {
        setErr(null);
        setEditingUser(u);

        setEditForm({
            first: u.first || "",
            last: u.last || "",
            username: u.username || "",
            email: u.email || "",
            phone: u.phone || "",
            role: (u.role || "user") as any,
            active: !!u.active,
        });

        setEditPerms(normalizePerms((u as any).permissions));
    };

    const closeEdit = () => {
        setEditingUser(null);
        setEditPerms({});
    };

    const onRoleChangeEdit = (roleRaw: string) => {
        const role = roleRaw.trim();
        setEditForm((prev) => ({ ...prev, role }));

        const key = role.toLowerCase();
        if (presets[key]) setEditPerms(presets[key]);
    };

    const saveEdit = async () => {
        if (!editingUser) return;

        setSaving(true);
        setErr(null);
        try {
            await UsersAPI.update(editingUser.id, {
                ...editForm,
                permissions: editPerms as Record<string, boolean>,
            });

            await load();
            closeEdit();
        } catch (e: any) {
            setErr(e?.response?.data?.message || "Failed to update user");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            {err && <div className="text-sm text-wa-red">{err}</div>}

            {/* CREATE USER */}
            <Card>
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold">Register a user</h2>
                        <p className="text-xs text-gray-500 mt-1">
                            Create staff accounts and assign permissions.
                        </p>
                    </div>

                    <Button variant="ghost" onClick={load} disabled={loading}>
                        {loading ? "Refreshing..." : "Refresh"}
                    </Button>
                </div>

                <form onSubmit={createUser} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Input
                        placeholder="Username"
                        value={form.username}
                        onChange={(e) => setForm({ ...form, username: e.target.value })}
                    />
                    <Input
                        placeholder="First name"
                        value={form.first}
                        onChange={(e) => setForm({ ...form, first: e.target.value })}
                    />
                    <Input
                        placeholder="Last name"
                        value={form.last}
                        onChange={(e) => setForm({ ...form, last: e.target.value })}
                    />
                    <Input
                        placeholder="Email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                    <Input
                        placeholder="Phone (+254...)"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                    <Input
                        placeholder="Role (admin/user/receptionist/nurse/doctor)"
                        value={form.role}
                        onChange={(e) => onRoleChangeCreate(e.target.value)}
                    />

                    <Input
                        className="md:col-span-2"
                        placeholder="Temporary password"
                        type="password"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />

                    <div className="md:col-span-2 mt-2">
                        <h3 className="text-sm font-semibold text-gray-700 mb-2">Permissions</h3>
                        <PermissionsPicker value={permissions} onChange={setPermissions} />
                    </div>

                    <div className="md:col-span-2">
                        <Button type="submit" disabled={loading}>
                            Create user
                        </Button>
                    </div>
                </form>
            </Card>

            {/* USERS TABLE */}
            <Card>
                <h2 className="text-lg font-semibold">All users</h2>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Name</th>
                            <th className="p-2">Username</th>
                            <th className="p-2">Email</th>
                            <th className="p-2">Role</th>
                            <th className="p-2">Active</th>
                            <th className="p-2">Action</th>
                        </tr>
                        </thead>

                        <tbody>
                        {loading && (
                            <tr>
                                <td colSpan={6} className="p-4 text-center text-gray-500">
                                    Loading users...
                                </td>
                            </tr>
                        )}

                        {!loading && users.length === 0 && (
                            <tr>
                                <td colSpan={6} className="p-4 text-center text-gray-500">
                                    No users found.
                                </td>
                            </tr>
                        )}

                        {!loading &&
                            users.map((u) => (
                                <tr key={u.id} className="border-t">
                                    <td className="p-2">
                                        {u.first} {u.last}
                                    </td>
                                    <td className="p-2">{u.username}</td>
                                    <td className="p-2">{u.email}</td>
                                    <td className="p-2 capitalize">{u.role}</td>
                                    <td className="p-2">
                                            <span
                                                className={
                                                    u.active ? "text-wa-green font-medium" : "text-wa-red font-medium"
                                                }
                                            >
                                                {u.active ? "Yes" : "No"}
                                            </span>
                                    </td>

                                    <td className="p-2">
                                        <div className="flex gap-2">
                                            <Button variant="ghost" onClick={() => openEdit(u)}>
                                                Edit
                                            </Button>

                                            <Button
                                                variant={u.active ? "danger" : "primary"}
                                                onClick={() => toggleActive(u)}
                                            >
                                                {u.active ? "Deactivate" : "Activate"}
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* EDIT MODAL */}
            <Modal
                open={!!editingUser}
                title={
                    editingUser
                        ? `Edit user: ${editingUser.username || editingUser.email}`
                        : "Edit user"
                }
                onClose={closeEdit}
            >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Input
                        placeholder="First name"
                        value={editForm.first}
                        onChange={(e) => setEditForm({ ...editForm, first: e.target.value })}
                    />
                    <Input
                        placeholder="Last name"
                        value={editForm.last}
                        onChange={(e) => setEditForm({ ...editForm, last: e.target.value })}
                    />
                    <Input
                        placeholder="Username"
                        value={editForm.username}
                        onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                    />
                    <Input
                        placeholder="Email"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    />
                    <Input
                        placeholder="Phone (+254...)"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    />
                    <Input
                        placeholder="Role (admin/user/receptionist/nurse/doctor)"
                        value={editForm.role}
                        onChange={(e) => onRoleChangeEdit(e.target.value)}
                    />

                    <div className="md:col-span-2 flex items-center gap-2 mt-1">
                        <input
                            type="checkbox"
                            className="h-4 w-4 accent-wa-green"
                            checked={editForm.active}
                            onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })}
                        />
                        <span className="text-sm text-gray-700">Active user</span>
                    </div>

                    <div className="md:col-span-2 mt-2">
                        <h3 className="text-sm font-semibold text-gray-700 mb-2">Permissions</h3>
                        <PermissionsPicker value={editPerms} onChange={setEditPerms} />
                    </div>

                    <div className="md:col-span-2 flex items-center justify-end gap-2 pt-2">
                        <Button variant="ghost" onClick={closeEdit} disabled={saving}>
                            Cancel
                        </Button>
                        <Button onClick={saveEdit} disabled={saving}>
                            {saving ? "Saving..." : "Save changes"}
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
