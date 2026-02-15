import React from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { Button } from "./Button";

export function Topbar() {
  const nav = useNavigate();
  const session = api.auth.getSession();

  return (
    <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
      <div className="md:hidden text-sm font-semibold text-slate-900">Panel Control</div>

      <div className="ml-auto flex items-center gap-3">
        <div className="text-right">
          <div className="text-xs text-slate-500">Usuario</div>
          <div className="text-sm font-medium text-slate-900">{session?.email ?? "-"}</div>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            api.auth.logout();
            nav("/login", { replace: true });
          }}
        >
          Salir
        </Button>
      </div>
    </header>
  );
}
