// src/components/ui/BillingOrderModal.tsx
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import type { BillingEncounter } from "../../types/billingEncounter";

import OrderItemsTable from "./OrderItemsTable";
import PaymentSection from "./PaymentSection";
import { money, calcOrderTotal, fullName } from "../../utils/billingOrders.helpers";

export default function BillingOrderModal(props: {
    open: boolean;
    activeEncounter: BillingEncounter | null;
    onClose: () => void;

    err: string | null;
    locked: boolean;

    // insurance states
    insuranceRequired: boolean;
    insuranceStatus: string;
    insuranceBlocked: boolean;
    insuranceOk: boolean;

    // patient payable (encounter)
    patientAmount: number;

    // display-only invoice info (optional, keep if you want)
    invoiceNo?: string | null;
    invoiceStatus?: string | null;
    invoiceCreatedAt?: string | null;
    cashier?: any;

    // permissions
    canInvoice: boolean;
    canTx: boolean;

    methods: any[];
    methodId: string;
    setMethodId: (v: string) => void;

    phone: string;
    setPhone: (v: string) => void;

    busy: boolean;

    // ✅ NEW actions from updated hook
    syncInvoices: () => void;         // creates/reuses patient invoices for ALL orders
    payCash: () => void;             // visit-level cash allocation (TransactionsAPI.payVisit)
    startVisitStk: () => void;        // visit-level STK (Mpesa intent)

    // intent state for UI
    intentId?: string | null;
    intentStatus?: string | null;

    refreshIntentStatus?: () => void;

    // manual mpesa fallback (intent-based)
    manualCode: string;
    setManualCode: (v: string) => void;
    savingManual: boolean;
    markIntentPaidManually: () => void;

    // printing
    printFacilityName?: string;
}) {
    const {
        open,
        activeEncounter,
        onClose,
        err,
        locked,

        insuranceRequired,
        insuranceStatus,
        insuranceBlocked,
        insuranceOk,

        patientAmount,

        invoiceNo,
        invoiceStatus,
        invoiceCreatedAt,
        cashier,

        canInvoice,
        canTx,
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
        refreshIntentStatus,

        manualCode,
        setManualCode,
        savingManual,
        markIntentPaidManually,

        printFacilityName = "YOUR FACILITY NAME",
    } = props;

    const printInvoice = () => window.print();

    if (!activeEncounter) return null;

    const first = (activeEncounter.orders?.[0] as any) || null;

    const visitNo = first?.visit?.visit_number || activeEncounter.visitNumber || "-";
    const patientFirst = first?.visit?.patient?.first || "";
    const patientLast = first?.visit?.patient?.last || "";
    const patientPhone = first?.visit?.patient?.phone || "-";
    const patientNo =
        (first?.visit as any)?.patient?.patient_no || activeEncounter.patientNo || "-";

    const orderType = first?.order_type || "-";

    const encounterTotal = Number(activeEncounter.total || 0);
    const shaAmount = Number((activeEncounter as any)?.shaAmount || 0);

    return (
        <Modal
            open={open}
            title={locked ? "View billed encounter" : "Bill encounter"}
            onClose={onClose}
        >
            <div className="space-y-4">
                {err && <div className="text-sm text-wa-red">{err}</div>}

                {insuranceBlocked && (
                    <div className="rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
                        Insurance is <b>{insuranceStatus}</b>. Verify with SHA before billing.
                    </div>
                )}

                {insuranceRequired && insuranceOk && (
                    <div className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-800">
                        Insurance approved. SHA portion is claimed separately. Billing here is for{" "}
                        <b>PATIENT copay only</b>.
                    </div>
                )}

                <Card>
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <div className="text-sm font-semibold text-gray-700">
                                {visitNo} — {patientFirst} {patientLast}
                            </div>

                            <div className="text-xs text-gray-500 mt-1">
                                Encounter:{" "}
                                <span className="font-mono">{activeEncounter.visitId}</span>
                            </div>

                            <div className="text-xs text-gray-500 mt-1">
                                Insurance:{" "}
                                <span className="font-semibold">
                  {insuranceRequired ? insuranceStatus : "cash"}
                </span>
                            </div>

                            <div className="text-xs text-gray-500 mt-1">
                                Total (encounter):{" "}
                                <span className="font-semibold">{money(encounterTotal)}</span>
                                {"  "}• Patient payable:{" "}
                                <span className="font-semibold">{money(patientAmount)}</span>
                                {insuranceRequired && (
                                    <>
                                        {"  "}• SHA amount:{" "}
                                        <span className="font-semibold">{money(shaAmount)}</span>
                                    </>
                                )}
                            </div>

                            {/* optional display-only */}
                            <div className="text-xs text-gray-500 mt-1">
                                Invoice: {invoiceNo || "—"} • Status: {invoiceStatus || "—"}
                            </div>
                        </div>

                        <div className="flex gap-2">
                            <Button variant="ghost" onClick={printInvoice}>
                                Print / Download
                            </Button>
                        </div>
                    </div>
                </Card>

                {/* ✅ show per-order sections */}
                <div className="space-y-3">
                    {activeEncounter.orders.map((o: any) => (
                        <Card key={o.id}>
                            <div className="flex items-center justify-between">
                                <div className="text-sm font-semibold text-gray-800">Order {o.id}</div>
                                <div className="text-xs text-gray-500">
                                    Status:{" "}
                                    <span className="font-semibold">{String(o.status || "-")}</span>
                                </div>
                            </div>

                            <div className="mt-3">
                                <div className="text-sm font-semibold text-gray-800 mb-2">
                                    Charges / Items
                                </div>
                                <OrderItemsTable order={o} />
                                <div className="mt-3 text-right text-sm font-semibold">
                                    Order total: {money(calcOrderTotal(o))}
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>

                {locked && (
                    <div className="rounded-lg bg-gray-50 border px-3 py-2 text-sm text-gray-600">
                        This encounter is completed/paid and cannot be billed again.
                    </div>
                )}

                {/* ✅ NEW PaymentSection props */}
                <PaymentSection
                    locked={locked}
                    insuranceOk={insuranceOk}
                    canInvoice={canInvoice}
                    canTx={canTx}
                    patientAmount={patientAmount}
                    methods={methods}
                    methodId={methodId}
                    setMethodId={setMethodId}
                    phone={phone}
                    setPhone={setPhone}
                    busy={busy}
                    syncInvoices={syncInvoices}
                    payCash={payCash}
                    startVisitStk={startVisitStk}
                    intentId={intentId}
                    intentStatus={intentStatus}
                    refreshIntentStatus={refreshIntentStatus}
                    manualCode={manualCode}
                    setManualCode={setManualCode}
                    savingManual={savingManual}
                    markIntentPaidManually={markIntentPaidManually}
                />

                {/* PRINT ONLY */}
                <div id="print-invoice" className="hidden print:block">
                    <div className="p-6">
                        <div className="flex items-start justify-between">
                            <div>
                                <div className="text-2xl font-bold">INVOICE</div>
                                <div className="text-sm text-gray-600">
                                    Invoice No:{" "}
                                    <span className="font-semibold">{invoiceNo || "—"}</span>
                                </div>
                                <div className="text-sm text-gray-600">
                                    Status:{" "}
                                    <span className="font-semibold">{invoiceStatus || "—"}</span>
                                </div>
                                <div className="text-sm text-gray-600">
                                    Date:{" "}
                                    <span className="font-semibold">
                    {invoiceCreatedAt
                        ? new Date(invoiceCreatedAt).toLocaleString()
                        : new Date().toLocaleString()}
                  </span>
                                </div>
                            </div>

                            <div className="text-right">
                                <div className="font-semibold text-lg">{printFacilityName}</div>
                                <div className="text-sm text-gray-600">Location / Address</div>
                                <div className="text-sm text-gray-600">Tel: 07xx xxx xxx</div>
                            </div>
                        </div>

                        <div className="mt-5">
                            <div className="font-semibold">Bill To</div>
                            <div className="text-sm">
                                {patientNo} — {patientFirst} {patientLast}
                            </div>
                            <div className="text-sm">Phone: {patientPhone}</div>
                            <div className="text-sm">Visit: {visitNo}</div>
                            <div className="text-sm">Order Type: {orderType}</div>
                            <div className="text-sm">
                                Insurance: {insuranceRequired ? insuranceStatus : "cash"}{" "}
                                {insuranceRequired ? "(SHA portion claimed separately)" : ""}
                            </div>
                            <div className="text-sm">
                                Patient payable: <b>{money(patientAmount)}</b>
                            </div>
                            {insuranceRequired && (
                                <div className="text-sm">
                                    SHA amount: <b>{money(shaAmount)}</b>
                                </div>
                            )}
                        </div>

                        <div className="mt-6 text-xs text-gray-600">
                            Cashier: <span className="font-semibold">{fullName(cashier)}</span>
                            <br />
                            Thank you.
                        </div>
                    </div>
                </div>
            </div>
        </Modal>
    );
}
