// pages/app/BillingOrdersPage.tsx
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import { useAuth } from "../../contexts/AuthContext";

import BillingOrdersTable from "../../components/ui/BillingOrdersTable";
import BillingOrderModal from "../../components/ui/BillingOrderModal";

import { useBillingOrders } from "../../hooks/useBillingOrders";
import { useBillingOrderDetails } from "../../hooks/useBillingOrderDetails";

export default function BillingOrdersPage() {
    const { auth } = useAuth();
    const perms = auth?.user?.permissions || {};

    const canView = !!perms["billing.orders.view"];
    const canInvoice = !!perms["billing.invoices.create"];
    const canTx = !!perms["billing.transactions.create"];

    // ✅ now returns encounters
    const {
        loading,
        err,
        q,
        setQ,
        reload,
        cashEncounters,
        archivedEncounters,
        insuredEncounters,// keep for now (or group archived too later)
    } = useBillingOrders(canView);

    // ✅ details hook now opens an encounter (one row per visit)
    const details = useBillingOrderDetails({
        authUser: auth?.user as any,
        canInvoice,
        canTx,
        onReloadAll: async () => {
            await reload();
        },
    });

    if (!canView) return <Card>You don’t have access to Billing Orders.</Card>;

    return (
        <div className="space-y-6">
            <Card>
                <div className="flex items-center gap-2">
                    <Input
                        placeholder="Search visit/patient..."
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                    />
                    <button
                        className="h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white"
                        onClick={() => reload()}
                    >
                        Refresh
                    </button>
                </div>

                {err && <div className="mt-3 text-sm text-wa-red">{err}</div>}
                {loading && <div className="mt-3 text-sm text-gray-500">Loading…</div>}
            </Card>

            <Card>
                <BillingOrdersTable
                    title="Cash Encounters"
                    encounters={cashEncounters}
                    onOpen={details.openEncounter}
                    showInsurance={false}
                />
            </Card>

            <Card>
                <BillingOrdersTable
                    title="Insured Encounters (SHA)"
                    encounters={insuredEncounters}
                    onOpen={details.openEncounter}
                    showInsurance={true}
                />
                <div className="mt-2 text-xs text-gray-500">
                    Note: Insured encounters can only be billed after SHA approval, and billing here is
                    for patient copay only.
                </div>
            </Card>

            {/* Optional: if your table still supports archived orders, keep as-is for now.
          Later you can create archivedEncounters the same way. */}
            <Card>
                <BillingOrdersTable
                    title="Archived"
                    encounters={archivedEncounters}
                    onOpen={details.openEncounter}
                    showInsurance={true}
                />
            </Card>


            {/* Modal stays the same component for now; details hook decides what "active" is.
          If you update the modal to accept encounter, you can rename props later. */}
            <BillingOrderModal
                open={details.open}
                activeEncounter={details.activeEncounter}
                onClose={details.close}
                err={details.err}
                locked={details.locked}
                insuranceRequired={details.insuranceRequired}
                insuranceStatus={details.insuranceStatus}
                insuranceBlocked={details.insuranceBlocked}
                insuranceOk={details.insuranceOk}
                patientAmount={details.patientAmount}

                // optional display-only (can remove later)
                invoiceNo={details.invoice?.invoice_no || null}
                invoiceStatus={details.invoice?.status || null}
                invoiceCreatedAt={details.invoice?.created_at || null}
                cashier={details.invoice?.created_by || auth?.user}

                canInvoice={canInvoice}
                canTx={canTx}

                methods={details.methods}
                methodId={details.methodId}
                setMethodId={details.setMethodId}
                phone={details.phone}
                setPhone={details.setPhone}

                busy={details.busy}

                // ✅ NEW (visit-level)
                syncInvoices={details.syncInvoices}
                payCash={details.payCash}
                startVisitStk={details.startVisitStk}

                intentId={details.intentId}
                intentStatus={details.intentStatus}
                refreshIntentStatus={details.refreshIntentStatus}

                manualCode={details.manualCode}
                setManualCode={details.setManualCode}
                savingManual={details.savingManual}
                markIntentPaidManually={details.markIntentPaidManually}
            />


        </div>
    );
}
