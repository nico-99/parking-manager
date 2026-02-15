import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import type { Client, ClientPayment, ClientVehicle, VehicleType } from "../types";

const VEHICLES: VehicleType[] = ["BICI", "MOTO", "AUTO", "4X4"];
const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS = 30;

function normalize(s: string) {
  return s.trim().toLowerCase();
}

function formatDate(iso?: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString();
}

function formatMoney(n: number) {
  return `$ ${Math.round(n).toLocaleString()}`;
}

function addDaysISO(isoDate: string, days: number) {
  const t = new Date(isoDate).getTime();
  return new Date(t + days * DAY_MS).toISOString();
}

function daysBetween(aIso: string, bIso: string) {
  const a = new Date(aIso).getTime();
  const b = new Date(bIso).getTime();
  return Math.floor((b - a) / DAY_MS);
}

function OverlayModal(props: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  if (!props.open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="text-base font-semibold text-slate-900">{props.title}</div>
          <button
            className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100"
            onClick={props.onClose}
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        <div className="p-4">{props.children}</div>

        {props.footer ? (
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
            {props.footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

type ClientRow = {
  client: Client;
  vehicles: ClientVehicle[];
  monthlyFee: number;
  paidThrough: string | null;
  nextDue: string | null;
  daysUntilDue: number | null; // negativo = vencido
};

export function Clients() {
  const session = api.auth.getSession();
  if (!session) return null;

  // Router ya bloquea, pero si entran raro, evitamos crash por throws del api.*
  if (session.role !== "admin") {
    return (
      <div className="space-y-2">
        <div className="text-xl font-semibold text-slate-900">Clientes</div>
        <div className="text-sm text-slate-600">No autorizado.</div>
      </div>
    );
  }

  const cfg = api.config.getConfig();

  const [q, setQ] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [vehicleOpen, setVehicleOpen] = useState(false);

  // Create client form
  const [cName, setCName] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cNotes, setCNotes] = useState("");

  // Add vehicle form
  const [vPlate, setVPlate] = useState("");
  const [vType, setVType] = useState<VehicleType>("AUTO");

  // Register payment form
  const [pAmount, setPAmount] = useState("");
  const [pMonths, setPMonths] = useState("1");
  const [pNote, setPNote] = useState("");
  const [pInvoice, setPInvoice] = useState<ClientPayment["invoice"] | undefined>(undefined);

  const clients = useMemo(() => {
    try {
      return api.clients.listClients().filter((c) => c.active);
    } catch (e: any) {
      toast.error(e?.message ?? "Error cargando clientes");
      return [];
    }
  }, []);

  const vehicles = useMemo(() => {
    try {
      return api.clients.listClientVehicles().filter((v) => v.active);
    } catch {
      return [];
    }
  }, []);

  const payments = useMemo(() => {
    try {
      return api.payments.listPayments();
    } catch {
      return [];
    }
  }, []);

  const rows: ClientRow[] = useMemo(() => {
    const qn = normalize(q);

    return clients
      .map((client) => {
        const vs = vehicles.filter((v) => v.clientId === client.id && v.active);

        const monthlyFee = vs.reduce((acc, v) => {
          const price = cfg.pricing.fijo.monthlyFixedPriceByVehicle[v.vehicleType] ?? 0;
          return acc + price;
        }, 0);

        // paidThrough = max coversTo
        const ps = payments.filter((p) => p.clientId === client.id);
        let paidThrough: string | null = null;
        for (const p of ps) {
          if (!paidThrough) paidThrough = p.coversTo;
          else if (new Date(p.coversTo).getTime() > new Date(paidThrough).getTime()) paidThrough = p.coversTo;
        }

        // Si no hay pagos: due "ya" (tomamos createdAt)
        const base = paidThrough ?? client.createdAt;
        const nextDue = addDaysISO(base, PERIOD_DAYS);

        const nowIso = new Date().toISOString();
        const daysUntilDue = daysBetween(nowIso, nextDue); // positivo = falta, negativo = vencido

        return { client, vehicles: vs, monthlyFee, paidThrough, nextDue, daysUntilDue };
      })
      .filter((r) => {
        if (!qn) return true;

        const inClient =
          normalize(r.client.name).includes(qn) ||
          normalize(r.client.email).includes(qn) ||
          normalize(r.client.phone).includes(qn);

        const inPlates = r.vehicles.some((v) => normalize(v.plate).includes(qn));

        return inClient || inPlates;
      })
      .sort((a, b) => {
        // vencidos primero, luego por cercanía al vencimiento
        const da = a.daysUntilDue ?? 0;
        const db = b.daysUntilDue ?? 0;
        if (da < 0 && db >= 0) return -1;
        if (db < 0 && da >= 0) return 1;
        return da - db;
      });
  }, [clients, vehicles, payments, q, cfg.pricing.fijo.monthlyFixedPriceByVehicle]);

  const selected = useMemo(() => {
    if (!selectedClientId) return null;
    return rows.find((r) => r.client.id === selectedClientId) ?? null;
  }, [rows, selectedClientId]);

  const selectedPayments = useMemo(() => {
    if (!selected) return [];
    return payments
      .filter((p) => p.clientId === selected.client.id)
      .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());
  }, [payments, selected]);

  function resetCreateForm() {
    setCName("");
    setCEmail("");
    setCPhone("");
    setCNotes("");
  }

  function openCreate() {
    resetCreateForm();
    setCreateOpen(true);
  }

  function createClient() {
    if (!cName.trim()) return toast.error("Nombre obligatorio");
    if (!cEmail.trim()) return toast.error("Email obligatorio");
    if (!cPhone.trim()) return toast.error("Teléfono obligatorio");

    try {
      const c = api.clients.createClient({
        name: cName,
        email: cEmail,
        phone: cPhone,
        notes: cNotes,
      });
      toast.success("Cliente creado");
      setCreateOpen(false);
      setSelectedClientId(c.id);

      // recargar “simple” (sin estado global): reload duro del page data
      window.location.reload();
    } catch (e: any) {
      toast.error(e?.message ?? "Error creando cliente");
    }
  }

  function openAddVehicle(clientId: string) {
    setSelectedClientId(clientId);
    setVPlate("");
    setVType("AUTO");
    setVehicleOpen(true);
  }

  function addVehicle() {
    if (!selected) return;
    if (!vPlate.trim()) return toast.error("Patente obligatoria");

    try {
      api.clients.addVehicleToClient(selected.client.id, vPlate, vType);
      toast.success("Vehículo agregado");
      setVehicleOpen(false);
      window.location.reload();
    } catch (e: any) {
      toast.error(e?.message ?? "Error agregando vehículo");
    }
  }

  function removeVehicle(vehicleId: string) {
    if (!confirm("¿Dar de baja esta patente?")) return;
    try {
      api.clients.removeVehicle(vehicleId);
      toast.success("Vehículo dado de baja");
      window.location.reload();
    } catch (e: any) {
      toast.error(e?.message ?? "Error");
    }
  }

  function openRegisterPayment(clientId: string) {
    setSelectedClientId(clientId);
    setPAmount("");
    setPMonths("1");
    setPNote("");
    setPInvoice(undefined);
    setPaymentOpen(true);

    // sugerencia de monto: fee mensual * meses
    const row = rows.find((r) => r.client.id === clientId);
    if (row) {
      const suggested = row.monthlyFee;
      if (suggested > 0) setPAmount(String(suggested));
    }
  }

  function onInvoiceFile(file: File | null) {
    if (!file) {
      setPInvoice(undefined);
      return;
    }

    // Advertencia real: localStorage revienta fácil
    if (file.size > 800_000) {
      toast.error("Archivo muy grande para localStorage. Usá uno más liviano (<800KB).");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      setPInvoice({
        filename: file.name,
        mime: file.type || "application/octet-stream",
        dataUrl,
      });
    };
    reader.readAsDataURL(file);
  }

  function registerPayment() {
    if (!selected) return;

    const amount = Number(pAmount);
    const monthsCovered = Number(pMonths);

    if (!Number.isFinite(amount) || amount <= 0) return toast.error("Monto inválido (> 0)");
    if (!Number.isInteger(monthsCovered) || monthsCovered <= 0) return toast.error("Meses inválidos (>= 1)");

    try {
      api.payments.registerPayment({
        clientId: selected.client.id,
        amount,
        monthsCovered,
        note: pNote,
        invoice: pInvoice,
      });
      toast.success("Pago registrado");
      setPaymentOpen(false);
      window.location.reload();
    } catch (e: any) {
      toast.error(e?.message ?? "Error registrando pago");
    }
  }

  const summary = useMemo(() => {
    let due = 0;
    let ok = 0;
    for (const r of rows) {
      if (r.daysUntilDue != null && r.daysUntilDue < 0) due++;
      else ok++;
    }
    return { due, ok, total: rows.length };
  }, [rows]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-xl font-semibold text-slate-900">Clientes</div>
          <div className="text-sm text-slate-600">
            Solo Admin · Fijos con múltiples patentes · Pagos manuales
          </div>
        </div>

        <div className="flex gap-2">
          <Button onClick={openCreate}>Nuevo cliente</Button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="w-full md:max-w-md">
            <Input
              label="Buscar (nombre, email, teléfono o patente)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ej: supermercado / AAA000"
            />
          </div>

          <div className="text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{summary.total}</span> clientes ·{" "}
            <span className="font-semibold text-rose-700">{summary.due}</span> vencidos ·{" "}
            <span className="font-semibold text-emerald-700">{summary.ok}</span> al día
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* LISTA */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-3 text-sm font-semibold text-slate-900">
            Lista
          </div>

          <div className="max-h-[70vh] overflow-auto">
            {rows.length === 0 ? (
              <div className="p-4 text-sm text-slate-600">No hay clientes con esos filtros.</div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {rows.map((r) => {
                  const selected = selectedClientId === r.client.id;
                  const overdue = r.daysUntilDue != null && r.daysUntilDue < 0;

                  return (
                    <li
                      key={r.client.id}
                      className={[
                        "cursor-pointer p-3 hover:bg-slate-50",
                        selected ? "bg-slate-50" : "",
                      ].join(" ")}
                      onClick={() => setSelectedClientId(r.client.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-900">{r.client.name}</div>
                          <div className="text-xs text-slate-600">{r.client.email} · {r.client.phone}</div>
                        </div>
                        <div
                          className={[
                            "rounded-full px-2 py-1 text-xs font-semibold",
                            overdue ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700",
                          ].join(" ")}
                        >
                          {overdue ? "VENCIDO" : "AL DÍA"}
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="rounded-full bg-slate-100 px-2 py-1">
                          Patentes: {r.vehicles.length}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-1">
                          Mensual: {formatMoney(r.monthlyFee)}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-1">
                          Próx. venc.: {r.nextDue ? formatDate(r.nextDue) : "-"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* DETALLE */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-3 text-sm font-semibold text-slate-900">
            Detalle
          </div>

          {!selected ? (
            <div className="p-4 text-sm text-slate-600">Elegí un cliente para ver detalle.</div>
          ) : (
            <div className="space-y-4 p-4">
              <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="text-lg font-semibold text-slate-900">{selected.client.name}</div>
                  <div className="text-sm text-slate-600">
                    {selected.client.email} · {selected.client.phone}
                  </div>
                  {selected.client.notes ? (
                    <div className="mt-1 text-sm text-slate-600">{selected.client.notes}</div>
                  ) : null}
                </div>

                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => openAddVehicle(selected.client.id)}>
                    Agregar patente
                  </Button>
                  <Button onClick={() => openRegisterPayment(selected.client.id)}>Registrar pago</Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs font-medium text-slate-600">Mensual total</div>
                  <div className="text-lg font-semibold text-slate-900">
                    {formatMoney(selected.monthlyFee)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs font-medium text-slate-600">Pagado hasta</div>
                  <div className="text-sm font-semibold text-slate-900">
                    {selected.paidThrough ? formatDate(selected.paidThrough) : "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs font-medium text-slate-600">Próximo vencimiento</div>
                  <div className="text-sm font-semibold text-slate-900">
                    {selected.nextDue ? formatDate(selected.nextDue) : "—"}
                  </div>
                  {selected.daysUntilDue != null ? (
                    <div className="text-xs text-slate-600">
                      {selected.daysUntilDue < 0
                        ? `Vencido hace ${Math.abs(selected.daysUntilDue)} días`
                        : `Faltan ${selected.daysUntilDue} días`}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Vehículos */}
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-900">Patentes</div>
                {selected.vehicles.length === 0 ? (
                  <div className="text-sm text-slate-600">No tiene patentes activas.</div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-white">
                        <tr className="border-b border-slate-200">
                          <th className="p-2 text-left">Patente</th>
                          <th className="p-2 text-left">Vehículo</th>
                          <th className="p-2 text-left">Agregado</th>
                          <th className="p-2 text-right"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {selected.vehicles.map((v) => (
                          <tr key={v.id} className="border-b border-slate-100">
                            <td className="p-2 font-semibold">{v.plate}</td>
                            <td className="p-2">{v.vehicleType}</td>
                            <td className="p-2">{formatDate(v.addedAt)}</td>
                            <td className="p-2 text-right">
                              <button
                                className="rounded-lg px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                                onClick={() => removeVehicle(v.id)}
                              >
                                Dar de baja
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Pagos */}
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-900">Pagos realizados</div>

                {selectedPayments.length === 0 ? (
                  <div className="text-sm text-slate-600">No hay pagos registrados.</div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-white">
                        <tr className="border-b border-slate-200">
                          <th className="p-2 text-left">Fecha</th>
                          <th className="p-2 text-left">Cobertura</th>
                          <th className="p-2 text-left">Meses</th>
                          <th className="p-2 text-left">Monto</th>
                          <th className="p-2 text-right">Factura</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedPayments.map((p) => (
                          <tr key={p.id} className="border-b border-slate-100">
                            <td className="p-2">{formatDate(p.paidAt)}</td>
                            <td className="p-2">
                              <div className="text-xs text-slate-600">Desde</div>
                              <div className="font-medium">{formatDate(p.coversFrom)}</div>
                              <div className="mt-1 text-xs text-slate-600">Hasta</div>
                              <div className="font-medium">{formatDate(p.coversTo)}</div>
                            </td>
                            <td className="p-2">{p.monthsCovered}</td>
                            <td className="p-2 font-semibold">{formatMoney(p.amount)}</td>
                            <td className="p-2 text-right">
                              {p.invoice?.dataUrl ? (
                                <a
                                  className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                                  href={p.invoice.dataUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Ver
                                </a>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="text-xs text-slate-500">
                  Nota: adjuntar factura en localStorage es frágil (tamaño limitado). En producción debería ir a backend.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: Crear cliente */}
      <OverlayModal
        open={createOpen}
        title="Nuevo cliente"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={createClient}>Crear</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input label="Nombre" value={cName} onChange={(e) => setCName(e.target.value)} />
          <Input label="Email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} />
          <Input label="Teléfono" value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
          <Input label="Notas (opcional)" value={cNotes} onChange={(e) => setCNotes(e.target.value)} />
        </div>
      </OverlayModal>

      {/* MODAL: Agregar vehículo */}
      <OverlayModal
        open={vehicleOpen}
        title="Agregar patente"
        onClose={() => setVehicleOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setVehicleOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={addVehicle}>Agregar</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Patente"
            value={vPlate}
            onChange={(e) => setVPlate(e.target.value)}
            placeholder="AAA000 / AA000AA"
          />

          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-700">Tipo de vehículo</div>
            <select
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
              value={vType}
              onChange={(e) => setVType(e.target.value as VehicleType)}
            >
              {VEHICLES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <div className="text-xs text-slate-500">
            La patente debe ser única globalmente (no se puede asignar a dos clientes).
          </div>
        </div>
      </OverlayModal>

      {/* MODAL: Registrar pago */}
      <OverlayModal
        open={paymentOpen}
        title="Registrar pago"
        onClose={() => setPaymentOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPaymentOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={registerPayment}>Confirmar pago</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Monto pagado"
            value={pAmount}
            onChange={(e) => setPAmount(e.target.value)}
            inputMode="numeric"
            placeholder="Ej: 120000"
          />

          <Input
            label="Meses cubiertos (permite adelantos)"
            value={pMonths}
            onChange={(e) => setPMonths(e.target.value)}
            inputMode="numeric"
            placeholder="Ej: 1"
          />

          <Input
            label="Nota (opcional)"
            value={pNote}
            onChange={(e) => setPNote(e.target.value)}
            placeholder="Ej: pagó 3 meses por adelantado"
          />

          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-700">Factura (opcional)</div>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => onInvoiceFile(e.target.files?.[0] ?? null)}
            />
            {pInvoice ? (
              <div className="mt-2 text-xs text-slate-600">
                Adjuntado: <span className="font-semibold">{pInvoice.filename}</span>
              </div>
            ) : (
              <div className="mt-2 text-xs text-slate-500">Sin adjunto.</div>
            )}
          </label>

          <div className="text-xs text-slate-500">
            Consejo: para clientes con múltiples patentes, el “mensual total” es la suma del fijo de cada vehículo.
          </div>
        </div>
      </OverlayModal>
    </div>
  );
}
