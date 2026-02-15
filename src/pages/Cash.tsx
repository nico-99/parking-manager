import React from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Modal } from "../components/Modal";
import type { ExpenseCategory } from "../types";

const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "IMPUESTOS", label: "Impuestos" },
  { value: "SUELDOS", label: "Sueldos" },
  { value: "SERVICIOS", label: "Servicios" },
  { value: "ALQUILER", label: "Alquiler" },
  { value: "MANTENIMIENTO", label: "Mantenimiento" },
  { value: "PROVEEDORES", label: "Proveedores" },
  { value: "OTROS", label: "Otros" },
];

function monthLabel(year: number, month1to12: number) {
  const d = new Date(Date.UTC(year, month1to12 - 1, 1));
  return d.toLocaleString("es-AR", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function Cash() {
  const session = api.auth.getSession();
  if (!session) return null;

  if (session.role !== "admin") {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        No autorizado.
      </div>
    );
  }

  const [refresh, setRefresh] = React.useState(0);

  // Range histórico variable (por defecto últimos 14 días)
  const todayKey = new Date().toISOString().slice(0, 10);
  const d14 = new Date(Date.now() - 14 * 24 * 60 * 60000).toISOString().slice(0, 10);

  const [from, setFrom] = React.useState(d14);
  const [to, setTo] = React.useState(todayKey);

  const summary = React.useMemo(() => {
    void refresh;
    return api.economy.getMonthSummaryToDate();
  }, [refresh]);

  const fixed = summary.fixed;
  const expensesMonth = summary.expenses.total;

  const variableHistory = React.useMemo(() => {
    void refresh;
    return api.economy.getVariableIncomeHistory(from, to);
  }, [from, to, refresh]);

  const expenses = React.useMemo(() => {
    void refresh;
    return api.expenses.listExpenses();
  }, [refresh]);

  // --- Modal Agregar gasto ---
  const [expOpen, setExpOpen] = React.useState(false);
  const [expDate, setExpDate] = React.useState(todayKey);
  const [expCategory, setExpCategory] = React.useState<ExpenseCategory>("IMPUESTOS");
  const [expAmount, setExpAmount] = React.useState("");
  const [expNote, setExpNote] = React.useState("");

  const monthTitle = monthLabel(summary.year, summary.month);

  return (
    <div className="space-y-4">
      <div>
        <div className="text-xl font-semibold text-slate-900">Gestión Económica</div>
        <div className="text-sm text-slate-600">
          Resumen del mes ({monthTitle})
        </div>
      </div>

      {/* KPIs principales */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-sm font-semibold text-slate-900">Ingresos fijos (mes)</div>
          <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Pagos (cobrado)</div>
              <div className="text-lg font-semibold text-slate-900">$ {fixed.paidTotal.toLocaleString()}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">A pagar (pendiente)</div>
              <div className="text-lg font-semibold text-slate-900">$ {fixed.pendingTotal.toLocaleString()}</div>
            </div>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Esperado total: <b>$ {fixed.expectedTotal.toLocaleString()}</b> — Vehículos activos: <b>{fixed.activeVehiclesCount}</b>
            {fixed.creditTotal > 0 ? (
              <>
                {" "}— Crédito (pagos extra este mes): <b>$ {fixed.creditTotal.toLocaleString()}</b>
              </>
            ) : null}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-sm font-semibold text-slate-900">Ingresos variables</div>
          <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Ingresos del día</div>
              <div className="text-lg font-semibold text-slate-900">$ {summary.variable.today.toLocaleString()}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Acumulado del mes</div>
              <div className="text-lg font-semibold text-slate-900">$ {summary.variable.monthToDate.toLocaleString()}</div>
            </div>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            * No incluye FIJOS.
          </div>
        </div>
      </div>

      {/* Totales / Neto */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-sm font-semibold text-slate-900">Resultado</div>

        <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Gastos (mes)</div>
            <div className="text-lg font-semibold text-slate-900">$ {expensesMonth.toLocaleString()}</div>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <div className="text-xs text-emerald-700">Neto real (cobrado - gastos)</div>
            <div className="text-2xl font-semibold text-emerald-900">
              $ {summary.totals.netReal.toLocaleString()}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-600">
              Neto esperado (incluye fijos pendientes)
            </div>
            <div className="text-2xl font-semibold text-slate-900">
              $ {summary.totals.netExpected.toLocaleString()}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Incluye pendientes FIJO: <b>$ {summary.totals.pendingFixed.toLocaleString()}</b>
            </div>
          </div>
        </div>
      </div>

      {/* Histórico variable */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-sm font-semibold text-slate-900">Histórico ingreso diario (variables)</div>
            <div className="text-xs text-slate-500">Rotativo + Estadía (sin FIJO)</div>
          </div>

          <div className="flex gap-2">
            <label className="block">
              <div className="mb-1 text-xs font-medium text-slate-700">Desde</div>
              <input
                type="date"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label className="block">
              <div className="mb-1 text-xs font-medium text-slate-700">Hasta</div>
              <input
                type="date"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="mt-3 overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-200">
                <th className="px-3 py-2 text-left font-semibold text-slate-700">Fecha</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-700">Ingreso</th>
              </tr>
            </thead>
            <tbody>
              {variableHistory.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-3 py-3 text-slate-500">
                    No hay datos en ese rango.
                  </td>
                </tr>
              ) : (
                variableHistory.map((d) => (
                  <tr key={d.date} className="border-b border-slate-100">
                    <td className="px-3 py-2 text-slate-700">{d.date}</td>
                    <td className="px-3 py-2 text-right font-semibold text-slate-900">
                      $ {d.total.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Gastos */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-slate-900">Gastos</div>
            <div className="text-xs text-slate-500">Registro manual (admin)</div>
          </div>
          <Button onClick={() => setExpOpen(true)}>Agregar gasto</Button>
        </div>

        <div className="mt-3 overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-200">
                <th className="px-3 py-2 text-left font-semibold text-slate-700">Fecha</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-700">Categoría</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-700">Monto</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-700">Nota</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-3 text-slate-500">
                    Todavía no registraste gastos.
                  </td>
                </tr>
              ) : (
                expenses.slice(0, 200).map((e) => (
                  <tr key={e.id} className="border-b border-slate-100">
                    <td className="px-3 py-2 text-slate-700">{e.date.slice(0, 10)}</td>
                    <td className="px-3 py-2 text-slate-700">{e.category}</td>
                    <td className="px-3 py-2 text-right font-semibold text-slate-900">
                      $ {e.amount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{e.note ?? "—"}</td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          try {
                            api.expenses.deleteExpense(e.id);
                            toast.success("Gasto eliminado");
                            setRefresh((x) => x + 1);
                          } catch (err: any) {
                            toast.error(err?.message ?? "Error");
                          }
                        }}
                      >
                        Borrar
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-2 text-xs text-slate-500">
          Se muestran hasta 200 registros (MVP).
        </div>
      </div>

      <Modal
        open={expOpen}
        title="Agregar gasto"
        onClose={() => setExpOpen(false)}
        onConfirm={() => {
          try {
            const amt = Number(expAmount);
            if (!Number.isFinite(amt) || amt <= 0) {
              toast.error("Monto inválido");
              return;
            }
            api.expenses.addExpense({
              date: expDate,
              category: expCategory,
              amount: amt,
              note: expNote,
            });
            toast.success("Gasto registrado");
            setExpOpen(false);
            setExpAmount("");
            setExpNote("");
            setRefresh((x) => x + 1);
          } catch (err: any) {
            toast.error(err?.message ?? "Error");
          }
        }}
        confirmText="Guardar"
      >
        <div className="space-y-3">
          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-700">Fecha</div>
            <input
              type="date"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
            />
          </label>

          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-700">Categoría</div>
            <select
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <Input
            label="Monto"
            value={expAmount}
            onChange={(e) => setExpAmount(e.target.value)}
            inputMode="numeric"
            placeholder="Ej: 250000"
          />

          <Input
            label="Nota (opcional)"
            value={expNote}
            onChange={(e) => setExpNote(e.target.value)}
            placeholder="Ej: ARBA enero"
          />

          <div className="text-xs text-slate-500">
            Tip: no guardes archivos grandes acá: localStorage se llena rápido.
          </div>
        </div>
      </Modal>
    </div>
  );
}
