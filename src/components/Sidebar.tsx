import { NavLink } from "react-router-dom";
import { api } from "../lib/api";

function linkClass(isActive: boolean) {
  return [
    "block rounded-lg px-3 py-2 text-sm font-medium",
    isActive ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100",
  ].join(" ");
}

export function Sidebar() {
  const session = api.auth.getSession();
  if (!session) return null;

  const isAdmin = session.role === "admin";

  return (
    <aside className="w-full md:w-64 md:flex-shrink-0">
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="mb-3 px-2">
          <div className="text-sm font-semibold text-slate-900">Panel Control</div>
          <div className="text-xs text-slate-500">{isAdmin ? "Admin" : "Empleado"}</div>
        </div>

        <nav className="space-y-1">
          <NavLink to="/dashboard" className={({ isActive }) => linkClass(isActive)}>
            Dashboard
          </NavLink>

          <NavLink to="/movements" className={({ isActive }) => linkClass(isActive)}>
            Movimientos
          </NavLink>

          <NavLink to="/entry/new" className={({ isActive }) => linkClass(isActive)}>
            Nuevo ingreso
          </NavLink>

          {isAdmin && (
            <>
              <div className="my-2 border-t border-slate-200" />

              <NavLink to="/cash" className={({ isActive }) => linkClass(isActive)}>
                Gestión Económica
              </NavLink>

              <NavLink to="/clients" className={({ isActive }) => linkClass(isActive)}>
                Clientes
              </NavLink>

              <NavLink to="/settings" className={({ isActive }) => linkClass(isActive)}>
                Configuración
              </NavLink>
            </>
          )}
        </nav>
      </div>
    </aside>
  );
}
