import React from "react";

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
    label?: string;
};

export default function Input({
                                  label,
                                  className = "",
                                  ...props
                              }: InputProps) {
    return (
        <div className="space-y-1">
            {label && (
                <div className="text-xs font-medium text-gray-600">
                    {label}
                </div>
            )}

            <input
                {...props}
                className={[
                    "w-full rounded-lg border border-gray-300 px-3 py-2 outline-none",
                    "focus:ring-2 focus:ring-wa-green",
                    className,
                ].join(" ")}
            />
        </div>
    );
}
