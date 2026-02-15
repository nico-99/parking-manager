import React from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

export function Button(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const { className = "", variant = "primary", ...rest } = props;

  const base =
    "inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition " +
    "disabled:opacity-50 disabled:cursor-not-allowed";

  const styles: Record<Variant, string> = {
    primary: "bg-slate-900 text-white hover:bg-slate-800",
    secondary: "bg-slate-100 text-slate-900 hover:bg-slate-200",
    danger: "bg-red-600 text-white hover:bg-red-700",
    ghost: "bg-transparent text-slate-900 hover:bg-slate-100",
  };

  return <button className={`${base} ${styles[variant]} ${className}`} {...rest} />;
}
