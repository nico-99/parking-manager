import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { KpiCard } from "../components/KpiCard";
import { Button } from "../components/Button";
import type { Client, ClientPayment, ClientVehicle, VehicleType } from "../types";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function endOfToday() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function Dashboard() {
  const nav = useNavigate();
  const session = api.auth.getSession();
  if (!session) return null;

  const isAdmin = session.role === "admin";

  const cfg = api.config.getConfig();
  const capacity = Number.isFinite(cfg.capacity) && cfg.capacity > 0 ? cfg.capacity : 1;

  const kpis = useMemo(() => {
    const movements = api.movements.listMovements();
    const inside = movements.filter((m) => m.status === "IN");
    const insideCount = inside.length;
    const occ = Math.min(100, Math.round((insideCount / capacity) * 100));

    const t0 = startOfToday();
    const t1 = endOfToday();

    const outsToday = movements.filter((m) => {
      if (m.status !== "OUT" || !m.checkOutAt) return false;
      const t = new Date(m.checkOutAt).getTime();
      return t >= t0 && t <= t1;
    });

    // no contamos FIJOS como “ingreso del día”
    const outsTodayNoFixed = outsToday.filter((m) => m.stayType !== "FIJO");

    const incomeToday = outsTodayNoFixed.reduce(
      (acc, m) => acc + (m.amountPaid ?? m.amountCalculated ?? 0),
      0
    );

    const outsTodayCount = outsTodayNoFixed.length;

    return {
      insideCount,
      occ,
      incomeToday,
      outsTodayCount,
    };
  }, [capacity]);

  const adminKpis = useMemo(() => {
    if (!isAdmin) return null;

    try {
      const config = api.config.getConfig();

      const clients: Client[] = api.clients?.listClients?.() ?? [];
      const vehicles: ClientVehicle[] = api.clients?.listClientVehicles?.() ?? [];
      const payments: ClientPayment[] = api.payments?.listPayments?.() ?? [];

      const activeVehicles = vehicles.filter((v) => v.active);

      // Esperado mensual fijo: suma por vehículo activo (por patente)
      const expectedMonthly = activeVehicles.reduce((acc, v) => {
        const vt: VehicleType = v.vehicleType;
        const price = config.pricing.fijo.monthlyFixedPriceByVehicle[vt] ?? 0;
        return acc + price;
      }, 0);

      // Pagado este mes (mes calendario): suma de pagos con paidAt dentro del mes
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime();

      const paidThisMonth = payments.reduce((acc, p) => {
        const t = new Date(p.paidAt).getTime();
        if (t < monthStart || t > monthEnd) return acc;
        return acc + (p.amount ?? 0);
      }, 0);

      const pendingThisMonth = Math.max(0, expectedMonthly - paidThisMonth);

      return {
        fixedExpected: expectedMonthly,
        fixedPaid: paidThisMonth,
        fixedPending: pendingThisMonth,
        clientsCount: clients.length,
        activeVehiclesCount: activeVehicles.length,
      };
    } catch {
      return {
        fixedExpected: 0,
        fixedPaid: 0,
        fixedPending: 0,
        clientsCount: 0,
        activeVehiclesCount: 0,
      };
    }
  }, [isAdmin]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-xl font-semibold text-slate-900">Dashboard</div>
          <div className="text-sm text-slate-600">
            Hola, <span className="font-medium">{session.email}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => nav("/entry/new")}>Nuevo ingreso</Button>
          <Button variant="secondary" onClick={() => nav("/movements?tab=in")}>
            Autos adentro
          </Button>

          {isAdmin && (
            <>
              <Button variant="secondary" onClick={() => nav("/cash")}>
                Gestión Económica
              </Button>
              <Button variant="secondary" onClick={() => nav("/clients")}>
                Clientes
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <KpiCard title="Autos adentro" value={String(kpis.insideCount)} />
        <KpiCard title="Ocupación" value={`${kpis.occ}%`} hint={`Capacidad: ${capacity}`} />

        {isAdmin ? (
          <>
            <KpiCard title="Ingresos del día" value={`$ ${kpis.incomeToday.toLocaleString()}`} hint="Sin FIJOS" />
            <KpiCard title="Egresos del día" value={String(kpis.outsTodayCount)} hint="Cantidad" />
          </>
        ) : (
          <>
            <KpiCard title="Ingresos del día" value="—" hint="Solo Admin" />
            <KpiCard title="Egresos del día" value={String(kpis.outsTodayCount)} hint="Cantidad" />
          </>
        )}
      </div>

      {isAdmin && adminKpis && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <KpiCard
            title="Fijos del mes"
            value={`$ ${adminKpis.fixedPaid.toLocaleString()}`}
            hint={`Pagado — Pendiente: $ ${adminKpis.fixedPending.toLocaleString()}`}
          />
          <KpiCard
            title="Esperado mensual"
            value={`$ ${adminKpis.fixedExpected.toLocaleString()}`}
            hint="Suma por patentes activas"
          />
          <KpiCard
            title="Clientes / Patentes"
            value={`${adminKpis.clientsCount} / ${adminKpis.activeVehiclesCount}`}
            hint="Clientes FIJOS"
          />
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-sm font-semibold text-slate-900">Acciones rápidas</div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => nav("/entry/new")}>Registrar ingreso</Button>
          <Button variant="secondary" onClick={() => nav("/movements?tab=in")}>
            Ver autos adentro
          </Button>

          {isAdmin && (
            <>
              <Button variant="secondary" onClick={() => nav("/cash")}>
                Ver Gestión Económica
              </Button>
              <Button variant="secondary" onClick={() => nav("/settings")}>
                Configuración
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
