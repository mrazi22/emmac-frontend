export default function Card({
                                 children,
                                 className = "",
                             }: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div
            className={[
                "bg-white rounded-2xl shadow p-6",
                className,
            ].join(" ")}
        >
            {children}
        </div>
    );
}
