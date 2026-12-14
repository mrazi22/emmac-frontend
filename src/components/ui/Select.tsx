import type { SelectHTMLAttributes } from "react";

export default function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
    const { className = "", ...rest } = props;
    return (
        <select
            {...rest}
            className={
                "w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-wa-green/30 " +
                className
            }
        />
    );
}
