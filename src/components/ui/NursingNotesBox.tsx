import { useState } from "react";
import Card from "./Card";
import Button from "./Button";
import type { AdmissionNursingNote } from "../../types/admissionCare.types";

const who = (u?: any) => u?.username || u?.email || [u?.first, u?.last].filter(Boolean).join(" ") || "-";

export default function NursingNotesBox({
                                            items,
                                            loading,
                                            busy,
                                            onSave,
                                        }: {
    items: AdmissionNursingNote[];
    loading: boolean;
    busy: boolean;
    onSave: (note: string) => void;
}) {
    const [text, setText] = useState("");

    const submit = () => {
        const t = text.trim();
        if (!t) return;
        onSave(t);
        setText("");
    };

    return (
        <Card>
            <div className="text-sm font-semibold text-gray-800">Nursing notes</div>

            <div className="mt-3">
        <textarea
            className="w-full min-h-[110px] rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a nursing note..."
        />
            </div>

            <div className="mt-2">
                <Button onClick={submit} disabled={busy}>
                    {busy ? "Saving..." : "Save note"}
                </Button>
            </div>

            {loading && <div className="mt-3 text-sm text-gray-500">Loading notes...</div>}

            {!loading && items.length === 0 && (
                <div className="mt-3 text-sm text-gray-600">No nursing notes yet.</div>
            )}

            {!loading && items.length > 0 && (
                <div className="mt-4 space-y-2">
                    {items.map((n) => (
                        <div key={n.id} className="rounded-xl border border-gray-200 p-3">
                            <div className="flex items-center justify-between">
                                <div className="text-sm font-semibold text-gray-700">{who(n.created_by)}</div>
                                <div className="text-xs text-gray-500">
                                    {n.created_at ? new Date(n.created_at).toLocaleString() : "-"}
                                </div>
                            </div>
                            <div className="mt-2 text-sm text-gray-700 whitespace-pre-wrap">{n.note}</div>
                        </div>
                    ))}
                </div>
            )}
        </Card>
    );
}
