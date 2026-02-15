import React from "react";

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
};

export const Input = React.forwardRef<HTMLInputElement, Props>(function Input(
  props,
  ref
) {
  const { label, error, className = "", ...rest } = props;

  return (
    <label className="block">
      {label && <div className="mb-1 text-sm font-medium text-slate-700">{label}</div>}
      <input
        ref={ref}
        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300 ${
          error ? "border-red-500" : "border-slate-200"
        } ${className}`}
        {...rest}
      />
      {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
    </label>
  );
});
