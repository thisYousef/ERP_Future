import { ButtonHTMLAttributes, forwardRef } from "react";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success" | "default" | "destructive" | "link";
type ButtonSize = "sm" | "md" | "lg" | "default" | "icon";

const baseStyles =
  "btn inline-flex items-center justify-center rounded-xl font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-blue-600 text-white hover:bg-blue-700 focus:ring-cyan-500 shadow-lg shadow-cyan-500/30",
  default:
    "bg-blue-600 text-white hover:bg-blue-700 focus:ring-cyan-500 shadow-lg shadow-cyan-500/30",
  secondary:
    "bg-slate-100 text-slate-700 hover:bg-slate-200 focus:ring-slate-400 border border-slate-200",
  outline:
    "border-2 border-cyan-500 text-cyan-600 hover:bg-cyan-50 focus:ring-cyan-500 bg-white",
  ghost: "text-slate-600 hover:bg-slate-100 focus:ring-slate-400 shadow-none",
  link: "text-blue-600 underline-offset-4 hover:underline shadow-none",
  danger:
    "bg-red-500 text-white hover:bg-red-600 focus:ring-red-500 shadow-lg shadow-red-500/30",
  destructive:
    "bg-red-500 text-white hover:bg-red-600 focus:ring-red-500 shadow-lg shadow-red-500/30",
  success:
    "bg-green-600 text-white hover:bg-green-700 focus:ring-emerald-500 shadow-lg shadow-emerald-500/30",
};

const sizes: Record<ButtonSize, string> = {
  sm: "px-3.5 py-2 text-sm gap-1.5",
  md: "px-5 py-2.5 text-sm gap-2",
  default: "px-5 py-2.5 text-sm gap-2",
  lg: "px-6 py-3 text-base gap-2.5",
  icon: "h-9 w-9 p-0",
};

export function buttonVariants({ variant = "primary", size = "md", className = "" }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return `${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`.trim();
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", className = "", children, disabled, ...props }, ref) => (
    <button ref={ref} className={buttonVariants({ variant, size, className })} disabled={disabled} {...props}>
      {children}
    </button>
  )
);

Button.displayName = "Button";
