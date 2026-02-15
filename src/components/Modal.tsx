import React from "react";
import { Button } from "./Button";

export function Modal(props: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  onConfirm?: () => void;
  confirmText?: string;
  danger?: boolean;
}) {
  if (!props.open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
        <div className="border-b px-4 py-3">
          <div className="text-base font-semibold text-slate-900">{props.title}</div>
        </div>
        <div className="px-4 py-3 text-sm text-slate-700">{props.children}</div>
        <div className="flex justify-end gap-2 border-t px-4 py-3">
          <Button variant="secondary" onClick={props.onClose}>
            Cancelar
          </Button>
          {props.onConfirm && (
            <Button variant={props.danger ? "danger" : "primary"} onClick={props.onConfirm}>
              {props.confirmText ?? "Confirmar"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
