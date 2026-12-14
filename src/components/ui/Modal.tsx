import React from "react";

export default function Modal({
                                  open,
                                  title,
                                  onClose,
                                  children,
                              }: {
    open: boolean;
    title: string;
    onClose: () => void;
    children?: React.ReactNode; // ✅ FIX: optional
}) {
    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50">
            {/* backdrop */}
            <div className="absolute inset-0 bg-black/40" onClick={onClose} />

            {/* dialog */}
            <div className="absolute inset-0 flex items-center justify-center p-4">
                <div className="w-full max-w-4xl rounded-2xl bg-white shadow-xl border border-gray-200 overflow-hidden">
                    {/* header */}
                    <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
                        <div className="font-semibold text-wa-dark">{title}</div>
                        <button
                            type="button"
                            onClick={onClose}
                            className="text-gray-500 hover:text-wa-dark"
                            aria-label="Close"
                        >
                            ✕
                        </button>
                    </div>

                    {/* scroll area */}
                    <div className="max-h-[80vh] overflow-y-auto px-5 py-4">
                        {children ?? null}
                    </div>
                </div>
            </div>
        </div>
    );
}
