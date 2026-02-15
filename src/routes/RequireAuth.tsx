import { Navigate, Outlet, useLocation } from "react-router-dom";
import { api } from "../lib/api";
import type { Role } from "../types";

export function RequireAuth({ allowedRoles }: { allowedRoles?: Role[] }) {
  const location = useLocation();
  const session = api.auth.getSession();

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    // No autorizado: lo mando al dashboard (sin drama)
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
