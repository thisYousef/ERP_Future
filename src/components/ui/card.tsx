import { HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function Card({ children, className = "", ...props }: CardProps) {
  return (
    <div
      className={`card bg-white rounded-2xl shadow-lg border border-slate-100 overflow-hidden ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
export function CardTitle({ children, className = "", ...props }: CardProps) {
  return (
    <h3 className={`px-6 py-5 ${className}`} {...props}>
      {children}
    </h3>
  );
}

export function CardHeader({ children, className = "", ...props }: CardProps) {
  return (
    <div className={`px-6 py-5 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardContent({ children, className = "", ...props }: CardProps) {
  return (
    <div className={`px-6 py-5 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = "", ...props }: CardProps) {
  return (
    <div
      className={`px-6 py-4 border-t border-slate-100 bg-slate-50 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
