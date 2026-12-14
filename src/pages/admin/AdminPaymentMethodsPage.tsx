import { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Select from "../../components/ui/Select";

import type { PaymentGateway, PaymentMethod } from "../../types/payment";
import { PaymentGatewaysAPI } from "../../services/payment.api";
import { PaymentMethodsAPI, type CreatePaymentMethodReq } from "../../services/payment-methods.api";

const isSecretField = (name: string) =>
    /secret|key|credential|pass/i.test(name);

export default function AdminPaymentMethodsPage() {
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    const [gateways, setGateways] = useState<PaymentGateway[]>([]);
    const [methods, setMethods] = useState<PaymentMethod[]>([]);

    const [gatewayId, setGatewayId] = useState<string>("");
    const selectedGateway = useMemo(
        () => gateways.find((g) => g.id === gatewayId) || null,
        [gateways, gatewayId]
    );

    // Create form
    const [name, setName] = useState("M-Pesa");
    const [enabled, setEnabled] = useState(true);

    // values keyed by gateway field name
    const [values, setValues] = useState<Record<string, string>>({});

    const initValuesForGateway = (g: PaymentGateway | null) => {
        if (!g) return;
        const next: Record<string, string> = {};
        (g.fields || []).forEach((f) => (next[f.name] = ""));
        setValues(next);
    };

    const loadGatewaysAndMethods = async () => {
        setErr(null);
        setLoading(true);
        try {
            const gs = await PaymentGatewaysAPI.list();
            setGateways(gs);

            // pick first gateway by default
            const firstId = gs[0]?.id || "";
            setGatewayId((prev) => prev || firstId);

            // load all methods initially
            const ms = await PaymentMethodsAPI.list();
            setMethods(ms);

            // init values if we have a gateway
            const g0 = gs.find((x) => x.id === (gatewayId || firstId)) || null;
            initValuesForGateway(g0);
        } catch (e: unknown) {
            // @ts-expect-error axios-like error
            setErr(e?.response?.data?.message || "Failed to load payment methods");
            setGateways([]);
            setMethods([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadGatewaysAndMethods();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // When gateway changes, reset input values + (optional) filter list
    useEffect(() => {
        const g = gateways.find((x) => x.id === gatewayId) || null;
        initValuesForGateway(g);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [gatewayId]);

    const filterByGateway = async () => {
        if (!gatewayId) return;
        setErr(null);
        setLoading(true);
        try {
            const ms = await PaymentMethodsAPI.listByGateway(gatewayId);
            setMethods(ms);
        } catch (e: unknown) {
            // @ts-expect-error axios-like error
            setErr(e?.response?.data?.message || "Failed to load methods for gateway");
            setMethods([]);
        } finally {
            setLoading(false);
        }
    };

    const loadAll = async () => {
        setErr(null);
        setLoading(true);
        try {
            const ms = await PaymentMethodsAPI.list();
            setMethods(ms);
        } catch (e: unknown) {
            // @ts-expect-error axios-like error
            setErr(e?.response?.data?.message || "Failed to load methods");
            setMethods([]);
        } finally {
            setLoading(false);
        }
    };

    const createMethod = async (e: React.FormEvent) => {
        e.preventDefault();
        setErr(null);

        if (!selectedGateway) {
            setErr("Please select a gateway first.");
            return;
        }

        // build configurations from gateway.fields
        const configurations = (selectedGateway.fields || []).map((f) => ({
            key: f.name,
            value: values[f.name] ?? "",
        }));

        // validate required
        const missing = (selectedGateway.fields || [])
            .filter((f) => f.required)
            .filter((f) => !(values[f.name] ?? "").trim())
            .map((f) => f.label);

        if (missing.length) {
            setErr(`Missing required: ${missing.join(", ")}`);
            return;
        }

        const payload: CreatePaymentMethodReq = {
            gateway: selectedGateway.id,
            name,
            is_enabled: enabled,
            configurations,
        };

        setLoading(true);
        try {
            await PaymentMethodsAPI.create(payload);
            await loadAll(); // or filterByGateway() if you prefer staying filtered
        } catch (e: unknown) {
            // @ts-expect-error axios-like error
            setErr(e?.response?.data?.message || "Failed to create payment method");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            {err && <div className="text-sm text-wa-red">{err}</div>}

            <Card>
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-semibold">Payment Methods</h2>
                        <p className="text-sm text-gray-500 mt-1">
                            Map a gateway to an enabled method + save configurations (Mpesa credentials).
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={loadAll} disabled={loading}>
                            All methods
                        </Button>
                        <Button variant="ghost" onClick={filterByGateway} disabled={loading || !gatewayId}>
                            Filter by gateway
                        </Button>
                    </div>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <div className="text-sm text-gray-600 mb-1">Select gateway</div>
                        <Select value={gatewayId} onChange={(e) => setGatewayId(e.target.value)}>
                            {gateways.length === 0 ? (
                                <option value="">No gateways yet</option>
                            ) : (
                                gateways.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.display_name} ({g.code})
                                    </option>
                                ))
                            )}
                        </Select>
                    </div>

                    <div className="rounded-xl border border-gray-200 p-3">
                        <div className="text-sm font-semibold text-wa-dark">Selected gateway</div>
                        <div className="text-xs text-gray-500 mt-1">
                            {selectedGateway ? selectedGateway.description : "—"}
                        </div>
                    </div>
                </div>
            </Card>

            {/* Create method */}
            <Card>
                <h3 className="text-lg font-semibold">Create / Map Method</h3>
                <p className="text-sm text-gray-500 mt-1">
                    This is done once. A method stores the actual Mpesa credential values.
                </p>

                <form onSubmit={createMethod} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Input
                        placeholder="Method name (e.g. M-Pesa)"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />

                    <label className="flex items-center gap-2 text-sm text-gray-700 md:justify-end">
                        <input
                            type="checkbox"
                            className="h-4 w-4 accent-wa-green"
                            checked={enabled}
                            onChange={(e) => setEnabled(e.target.checked)}
                        />
                        Enabled
                    </label>

                    {/* Dynamic credential inputs */}
                    <div className="md:col-span-2 mt-2">
                        <div className="text-sm font-semibold text-gray-700 mb-2">
                            Configurations (from gateway fields)
                        </div>

                        {!selectedGateway ? (
                            <div className="text-sm text-gray-500">Select a gateway to see fields.</div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {(selectedGateway.fields || []).map((f) => (
                                    <div key={f.name}>
                                        <label className="text-sm text-gray-600">
                                            {f.label} {f.required ? <span className="text-wa-red">*</span> : null}
                                        </label>

                                        <Input
                                            type={isSecretField(f.name) ? "password" : "text"}
                                            placeholder={`Enter ${f.label}`}
                                            value={values[f.name] ?? ""}
                                            onChange={(e) =>
                                                setValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                                            }
                                        />
                                        <div className="text-[11px] text-gray-400 mt-1">{f.name}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="md:col-span-2">
                        <Button type="submit" disabled={loading || !selectedGateway}>
                            {loading ? "Saving..." : "Create payment method"}
                        </Button>
                    </div>
                </form>
            </Card>

            {/* Methods list */}
            <Card>
                <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Created methods</h3>
                    <Button variant="ghost" onClick={loadAll} disabled={loading}>
                        Refresh
                    </Button>
                </div>

                <div className="overflow-auto mt-4">
                    <table className="min-w-full text-sm">
                        <thead className="text-left text-gray-500">
                        <tr>
                            <th className="p-2">Method</th>
                            <th className="p-2">Gateway</th>
                            <th className="p-2">Enabled</th>
                            <th className="p-2">Configs</th>
                            <th className="p-2">Created</th>
                        </tr>
                        </thead>

                        <tbody>
                        {methods.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="p-4 text-center text-gray-500">
                                    No payment methods found.
                                </td>
                            </tr>
                        ) : (
                            methods.map((m) => (
                                <tr key={m.id} className="border-t">
                                    <td className="p-2 font-medium">{m.name}</td>
                                    <td className="p-2">
                                        {m.gateway?.display_name} ({m.gateway?.code})
                                    </td>
                                    <td className="p-2">
                      <span
                          className={
                              m.is_enabled
                                  ? "text-wa-green font-medium"
                                  : "text-wa-red font-medium"
                          }
                      >
                        {m.is_enabled ? "Yes" : "No"}
                      </span>
                                    </td>
                                    <td className="p-2">
                                        {Array.isArray(m.configurations) ? m.configurations.length : 0}
                                    </td>
                                    <td className="p-2 text-gray-500">
                                        {m.created_at ? new Date(m.created_at).toLocaleString() : "—"}
                                    </td>
                                </tr>
                            ))
                        )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
