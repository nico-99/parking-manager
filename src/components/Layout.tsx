import React from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function Layout() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex w-full flex-col">
          <Topbar />
          <main className="w-full p-4">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
