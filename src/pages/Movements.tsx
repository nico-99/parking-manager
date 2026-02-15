import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { DataTable } from "../components/DataTable";
import type { Column } from "../components/DataTable";
import { Button } from "../components/Button";
import type { Movement, PaymentMethod, StayType, VehicleType } from "../types";
import { formatDateTime, humanDurationFromMinutes, minutesBetween } from "../lib/time";
import { calculateAmount } from "../lib/pricing";

type Tab = "in" | "out";

type PlateStatus = "ACTIVE" | "INACTIVE" | "NONE";

function downloadCSV(filename: string, rows: Record<string, any>[]) {
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0] ?? {});
  const escape = (v: any) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function Movements() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") as Tab) || "in";

  const [qPlate, setQPlate] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [filterType, setFilterType] = useState<StayType | "ALL">("ALL");
  const [filterPay, setFilterPay] = useState<PaymentMethod | "ALL">("ALL");
  const [filterVehicle, setFilterVehicle] = useState<VehicleType | "ALL">("ALL");

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const all = api.movements.listMovements();

  const plateQuery = qPlate.trim().toUpperCase();

  const inRows = useMemo(() => {
    return all
      .filter((m) => m.status === "IN")
      .filter((m) => (plateQuery ? m.plate.includes(plateQuery) : true))
      .filter((m) => (filterVehicle === "ALL" ? true : m.vehicleType === filterVehicle))
      .slice(0, 500);
  }, [all, plateQuery, filterVehicle]);

  const outRows = useMemo(() => {
    const out = all.filter((m) => m.status === "OUT");

    return out
      .filter((m) => (plateQuery ? m.plate.includes(plateQuery) : true))
      .filter((m) => (filterVehicle === "ALL" ? true : m.vehicleType === filterVehicle))
      .filter((m) => (filterType === "ALL" ? true : m.stayType === filterType))
      .filter((m) => (filterPay === "ALL" ? true : m.paymentMethod === filterPay))
      .filter((m) => {
        if (!m.checkOutAt) return false;
        const t = new Date(m.checkOutAt).getTime();
        const fromOk = filterFrom ? t >= new Date(filterFrom + "T00:00:00").getTime() : true;
        const toOk = filterTo ? t <= new Date(filterTo + "T23:59:59").getTime() : true;
        return fromOk && toOk;
      })
      .slice(0, 2000);
  }, [all, plateQuery, filterVehicle, filterType, filterPay, filterFrom, filterTo]);

  const fixedPlateStatus = useMemo(() => {
    const plates = inRows
      .filter((m) => m.stayType === "FIJO")
      .map((m) => m.plate);

    return api.clients.getPlateStatusMap(plates);
  }, [inRows]);

  const columnsIn: Column<Movement>[] = [
    { key: "plate", header: "Patente", render: (m) => <span className="font-semibold">{m.plate}</span> },
    { key: "veh", header: "Vehículo", render: (m) => m.vehicleType },
    { key: "in", header: "Entrada", render: (m) => formatDateTime(m.checkInAt) },
    { key: "type", header: "Tipo", render: (m) => m.stayType },
    {
      key: "elapsed",
      header: "Tiempo",
      render: (m) => {
        void tick; // fuerza rerender para el “live”
        const mins = minutesBetween(m.checkInAt, new Date().toISOString());
        return humanDurationFromMinutes(mins);
      },
    },
    {
      key: "est",
      header: "Estimado",
      render: (m) => {
        if (m.stayType === "FIJO") return "—";
        const calc = calculateAmount(m, new Date().toISOString());
        return `$ ${calc.amount.toLocaleString()}`;
      },
    },
    {
      key: "action",
      header: "",
      render: (m) => {
        if (m.stayType === "FIJO") {
          const st = fixedPlateStatus[m.plate] as PlateStatus | undefined;

          const label =
            st === "ACTIVE" ? "FIJO ACTIVO" :
            st === "INACTIVE" ? "FIJO BAJA" :
            "FIJO";

          const cls =
            st === "ACTIVE"
              ? "bg-emerald-50 text-emerald-700"
              : st === "INACTIVE"
              ? "bg-rose-50 text-rose-700"
              : "bg-slate-100 text-slate-700";

          return (
            <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${cls}`}>
              {label}
            </span>
          );
        }

        return (
          <Button onClick={() => nav(`/checkout/${m.id}`)} variant="primary">
            Egresar
          </Button>
        );
      },
    },
  ];

  const columnsOut: Column<Movement>[] = [
    { key: "plate", header: "Patente", render: (m) => <span className="font-semibold">{m.plate}</span> },
    { key: "veh", header: "Vehículo", render: (m) => m.vehicleType },
    { key: "in", header: "Entrada", render: (m) => formatDateTime(m.checkInAt) },
    { key: "out", header: "Salida", render: (m) => (m.checkOutAt ? formatDateTime(m.checkOutAt) : "-") },
    { key: "type", header: "Tipo", render: (m) => m.stayType },
    {
      key: "amount",
      header: "Monto",
      render: (m) => `$ ${(m.amountPaid ?? m.amountCalculated ?? 0).toLocaleString()}`,
    },
    { key: "pay", header: "Medio", render: (m) => m.paymentMethod ?? "-" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-xl font-semibold text-slate-900">Movimientos</div>
          <div className="text-sm text-slate-600">Autos adentro e historial</div>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => nav("/entry/new")}>Nuevo ingreso</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant={tab === "in" ? "primary" : "secondary"} onClick={() => setSp({ tab: "in" })}>
          Autos adentro
        </Button>
        <Button variant={tab === "out" ? "primary" : "secondary"} onClick={() => setSp({ tab: "out" })}>
          Historial
        </Button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-700">Buscar patente</div>
            <input
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
              value={qPlate}
              onChange={(e) => setQPlate(e.target.value)}
              placeholder="AAA000 / AA000AA"
            />
          </label>

          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-700">Vehículo</div>
            <select
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
              value={filterVehicle}
              onChange={(e) => setFilterVehicle(e.target.value as any)}
            >
              <option value="ALL">Todos</option>
              <option value="BICI">BICI</option>
              <option value="MOTO">MOTO</option>
              <option value="AUTO">AUTO</option>
              <option value="4X4">4X4</option>
            </select>
          </label>

          {tab === "out" ? (
            <>
              <label className="block">
                <div className="mb-1 text-sm font-medium text-slate-700">Desde</div>
                <input
                  type="date"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                  value={filterFrom}
                  onChange={(e) => setFilterFrom(e.target.value)}
                />
              </label>

              <label className="block">
                <div className="mb-1 text-sm font-medium text-slate-700">Hasta</div>
                <input
                  type="date"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                  value={filterTo}
                  onChange={(e) => setFilterTo(e.target.value)}
                />
              </label>

              <div className="flex gap-2 md:col-span-2">
                <label className="block w-1/2">
                  <div className="mb-1 text-sm font-medium text-slate-700">Tipo</div>
                  <select
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as any)}
                  >
                    <option value="ALL">Todos</option>
                    <option value="ROTATIVO">ROTATIVO</option>
                    <option value="ESTADIA">ESTADIA</option>
                    <option value="FIJO">FIJO</option>
                  </select>
                </label>

                <label className="block w-1/2">
                  <div className="mb-1 text-sm font-medium text-slate-700">Pago</div>
                  <select
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                    value={filterPay}
                    onChange={(e) => setFilterPay(e.target.value as any)}
                  >
                    <option value="ALL">Todos</option>
                    <option value="EFECTIVO">EFECTIVO</option>
                    <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                    <option value="OTRO">OTRO</option>
                  </select>
                </label>
              </div>
            </>
          ) : (
            // en tab=in, completamos grilla para que no quede “rara”
            <div className="hidden md:block md:col-span-2" />
          )}
        </div>

        {tab === "out" && (
          <div className="mt-3 flex justify-end">
            <Button
              variant="secondary"
              onClick={() => {
                if (outRows.length === 0) {
                  toast.error("No hay datos para exportar");
                  return;
                }
                downloadCSV(`movimientos_${new Date().toISOString().slice(0, 10)}.csv`, [
                  ...outRows.map((m) => ({
                    plate: m.plate,
                    vehicleType: m.vehicleType,
                    checkInAt: m.checkInAt,
                    checkOutAt: m.checkOutAt ?? "",
                    stayType: m.stayType,
                    amount: m.amountPaid ?? m.amountCalculated ?? 0,
                    paymentMethod: m.paymentMethod ?? "",
                  })),
                ]);
                toast.success("CSV exportado");
              }}
            >
              Export CSV
            </Button>
          </div>
        )}
      </div>

      {tab === "in" ? (
        <DataTable columns={columnsIn} rows={inRows} pageSize={20} emptyText="No hay autos adentro" />
      ) : (
        <DataTable columns={columnsOut} rows={outRows} pageSize={25} emptyText="No hay egresos con esos filtros" />
      )}
    </div>
  );
}
