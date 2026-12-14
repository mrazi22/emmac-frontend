type AnyInsurance = {
    required?: boolean;
    status?: string;
    provider?: string;
    category?: string;
};

export default function InsuranceBadge({
                                           insurance,
                                           fallbackLabel = "CASH / MPESA",
                                       }: {
    insurance?: AnyInsurance | null;
    fallbackLabel?: string;
}) {
    const ins = insurance || null;

    const status = String(ins?.status || "not_required").toLowerCase();

    // ✅ consider insured if:
    // - required true (explicit)
    // - OR status is anything other than not_required (pending/approved/rejected/claimed)
    // - OR provider/category exists (common in visit insurance)
    const isInsured =
        ins?.required === true ||
        status !== "not_required" ||
        !!ins?.provider ||
        !!ins?.category;

    if (!isInsured || status === "not_required") {
        return (
            <span className="px-2 py-1 rounded-full border bg-gray-50 border-gray-100 text-gray-600 text-xs">
        {fallbackLabel}
      </span>
        );
    }

    const provider = String(ins?.provider || "SHA").toUpperCase();

    const base = "text-xs px-2 py-1 rounded-full border";
    const ok = "bg-green-50 border-green-100 text-green-700";
    const warn = "bg-yellow-50 border-yellow-100 text-yellow-800";
    const bad = "bg-red-50 border-red-100 text-red-700";
    const info = "bg-blue-50 border-blue-100 text-blue-700";
    const neutral = "bg-gray-50 border-gray-100 text-gray-600";

    const cls =
        status === "approved"
            ? ok
            : status === "pending"
                ? warn
                : status === "rejected"
                    ? bad
                    : status === "claimed"
                        ? info
                        : neutral;

    return (
        <span className={`${base} ${cls}`}>
      {`${provider} • ${status.toUpperCase()}`}
    </span>
    );
}
