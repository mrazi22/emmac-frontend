import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { money } from "../../utils/billingOrders.helpers";

type Props = {
    locked: boolean;
    insuranceOk: boolean;

    canInvoice: boolean;
    canTx: boolean;

    patientAmount: number;

    // payment method + phone
    methods: any[];
    methodId: string;
    setMethodId: (v: string) => void;

    phone: string;
    setPhone: (v: string) => void;

    busy: boolean;

    // ✅ Step 1: ensure invoices exist for ALL orders in encounter
    syncInvoices: () => void;

    // ✅ Cash: single visit-level payment
    payCash: () => void;

    // ✅ Mpesa: visit-level STK (intent-based)
    startVisitStk: () => void;

    // intent state (optional but recommended for UI)
    intentId?: string | null;
    intentStatus?: string | null;

    // manual mpesa fallback (intent-based)
    manualCode: string;
    setManualCode: (v: string) => void;
    savingManual: boolean;
    markIntentPaidManually: () => void;

    // optional: a refresh button (poll status)
    refreshIntentStatus?: () => void;
};

export default function PaymentSection(props: Props) {
    const {
        locked,
        insuranceOk,
        canInvoice,
        canTx,
        patientAmount,
        methods,
        methodId,
        setMethodId,
        phone,
        setPhone,
        busy,

        syncInvoices,
        payCash,
        startVisitStk,

        intentId,
        intentStatus,

        manualCode,
        setManualCode,
        savingManual,
        markIntentPaidManually,

        refreshIntentStatus,
    } = props;

    const disabled = locked || !insuranceOk;

    const canSync = canInvoice && !busy && !disabled;
    const canPay = canTx && !busy && !disabled && patientAmount > 0;

    const intentStatusNorm = String(intentStatus || "").toLowerCase();
    const showIntent =
        !!intentId || ["pending", "completed", "failed", "cancelled"].includes(intentStatusNorm);

    return (
        <div className={disabled ? "opacity-60 pointer-events-none" : ""}>
            <Card>
                <div className="text-sm font-semibold text-gray-800">Patient Payment</div>

                <div className="text-xs text-gray-500 mt-1">
                    Amount payable locally:{" "}
                    <span className="font-semibold">{money(patientAmount)}</span>
                </div>

                {/* Phone (only needed for STK push) */}
                <div className="mt-3">
                    <div className="text-xs text-gray-600">Phone (for STK Push)</div>
                    <Input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="2547..."
                    />
                </div>

                <div className="mt-3">
                    <div className="text-xs text-gray-600">Payment method</div>
                    <select
                        className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white w-full"
                        value={methodId}
                        onChange={(e) => setMethodId(e.target.value)}
                    >
                        {methods.length === 0 ? (
                            <option value="">No methods configured</option>
                        ) : (
                            methods.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.name}
                                </option>
                            ))
                        )}
                    </select>
                </div>

                {/* STEP 1: Sync invoices */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button onClick={syncInvoices} disabled={!canSync}>
                        {busy ? "Processing..." : "1) Sync Invoices"}
                    </Button>

                    <div className="text-[11px] text-gray-500">
                        Creates/reuses patient invoices for each order in this encounter.
                    </div>
                </div>

                {/* STEP 2: Pay */}
                <div className="mt-4">
                    <div className="text-xs text-gray-600 mb-2">2) Pay</div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button onClick={startVisitStk} disabled={!canPay || !phone.trim()}>
                            {busy ? "Processing..." : "Pay via STK Push"}
                        </Button>

                        <Button onClick={payCash} disabled={!canPay}>
                            {busy ? "Processing..." : "Record Cash Payment"}
                        </Button>

                        {!!refreshIntentStatus && (
                            <Button variant="ghost" onClick={refreshIntentStatus} disabled={busy}>
                                Refresh status
                            </Button>
                        )}
                    </div>

                    <div className="text-[11px] text-gray-500 mt-2">
                        STK Push is visit-level (single prompt) and allocates across invoices automatically.
                    </div>
                </div>

                {/* Intent status */}
                {showIntent && (
                    <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs">
                        <div>
                            Intent: <span className="font-mono">{intentId || "—"}</span>
                        </div>
                        <div className="mt-1">
                            Status: <span className="font-semibold">{intentStatus || "—"}</span>
                        </div>
                    </div>
                )}

                {/* Manual Mpesa fallback (intent-based) */}
                <div className="mt-6 border-t pt-4">
                    <div className="text-sm font-semibold text-gray-700">Manual Mpesa (fallback)</div>
                    <div className="text-xs text-gray-500 mt-1">
                        If callback delays, enter Mpesa receipt code and mark the <b>payment intent</b> as paid.
                    </div>

                    <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="md:col-span-2">
                            <div className="text-xs text-gray-600">Mpesa code</div>
                            <Input
                                value={manualCode}
                                onChange={(e) => setManualCode(e.target.value)}
                                placeholder="e.g. QGH7XK2P9A"
                            />
                        </div>

                        <div className="flex items-end">
                            <Button
                                onClick={markIntentPaidManually}
                                disabled={
                                    !canTx ||
                                    savingManual ||
                                    busy ||
                                    disabled ||
                                    !manualCode.trim() ||
                                    !intentId
                                }
                            >
                                {savingManual ? "Saving..." : "Mark as paid"}
                            </Button>
                        </div>
                    </div>

                    {!intentId && (
                        <div className="text-[11px] text-gray-500 mt-2">
                            Start STK Push first to generate an intent.
                        </div>
                    )}
                </div>
            </Card>
        </div>
    );
}
