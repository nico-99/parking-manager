import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./RequireAuth";

import { Layout } from "../components/Layout";

import { Login } from "../pages/Login";
import { Dashboard } from "../pages/Dashboard";
import { Movements } from "../pages/Movements";
import { NewEntry } from "../pages/NewEntry";
import { Checkout } from "../pages/Checkout";
import { Cash } from "../pages/Cash";
import { Settings } from "../pages/Settings";
import { Clients } from "../pages/Clients";

export function Router() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/login" element={<Login />} />

        {/* Private */}
        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/movements" element={<Movements />} />
            <Route path="/entry/new" element={<NewEntry />} />
            <Route path="/checkout/:id" element={<Checkout />} />

            {/* Admin only */}
            <Route element={<RequireAuth allowedRoles={["admin"]} />}>
              {/* /cash ahora es Gestión Económica */}
              <Route path="/cash" element={<Cash />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/clients" element={<Clients />} />
            </Route>
          </Route>
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
