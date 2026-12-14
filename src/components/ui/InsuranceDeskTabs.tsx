// src/pages/app/insurance/components/InsuranceDeskTabs.tsx

import type { TabKey } from "../../utils/insurance.helpers";

export default function InsuranceDeskTabs({
                                              tab,
                                              setTab,
                                          }: {
    tab: TabKey;
    setTab: (t: TabKey) => void;
}) {
    const tabs: TabKey[] = ["PENDING", "APPROVED", "REJECTED", "CLAIMED", "CLAIMS"];

    return (
        <div className="mt-4 flex gap-2 flex-wrap">
            {tabs.map((k) => {
                const active = tab === k;
                const label =
                    k === "PENDING"
                        ? "Pending"
                        : k === "APPROVED"
                            ? "Approved"
                            : k === "REJECTED"
                                ? "Rejected"
                                : k === "CLAIMED"
                                    ? "Claimed"
                                    : "Claims";

                return (
                    <button
                        key={k}
                        onClick={() => setTab(k)}
                        className={`px-3 py-2 rounded-xl text-sm border transition ${
                            active
                                ? "bg-green-50 border-green-100 text-wa-dark"
                                : "bg-white border-gray-200 text-gray-600"
                        }`}
                    >
                        {label}
                    </button>
                );
            })}
        </div>
    );
}
