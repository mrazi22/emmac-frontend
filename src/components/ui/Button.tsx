type ButtonSize = "sm" | "md" | "lg";

export default function Button(
    props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
        variant?: "primary" | "secondary" | "danger" | "ghost";
        size?: ButtonSize;
    }
) {
    const {
        variant = "primary",
        size = "md",
        className = "",
        ...rest
    } = props;

    const base =
        "rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed";

    const sizes: Record<ButtonSize, string> = {
        sm: "px-2 py-1 text-xs",
        md: "px-4 py-2 text-sm",
        lg: "px-6 py-3 text-base",
    };

    const variants = {
        primary: "bg-wa-green text-white hover:bg-wa-dark",
        secondary: "bg-gray-100 text-gray-800 hover:bg-gray-200",
        danger: "bg-wa-red text-white hover:opacity-90",
        ghost: "bg-transparent text-wa-green hover:bg-green-50",
    };

    return (
        <button
            className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
            {...rest}
        />
    );
}
