import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { api } from "../lib/api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Select } from "../components/Select";

import type { StayType, VehicleType } from "../types";
import { plateSchema } from "../lib/validation";

type FixedMode = "existing" | "new";

const VEHICLE_OPTIONS = [
  { value: "BICI", label: "BICI" },
  { value: "MOTO", label: "MOTO" },
  { value: "AUTO", label: "AUTO" },
  { value: "4X4", label: "4X4" },
] as const;

export function NewEntry() {
  const nav = useNavigate();
  const session = api.auth.getSession();
  if (!session) return null;
  const sessionId = session.id;

  const [plate, setPlate] = useState("");
  const [stayType, setStayType] = useState<StayType>("ROTATIVO");
  const [vehicleType, setVehicleType] = useState<VehicleType>("AUTO");
  const [note, setNote] = useState("");

  const [err, setErr] = useState<string | undefined>(undefined);

  // FIJO
  const [fixedMode, setFixedMode] = useState<FixedMode>("existing");
  const [searchPlate, setSearchPlate] = useState(""); // buscar cliente por patente
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [selectedClientLabel, setSelectedClientLabel] = useState<string>("");

  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");

  const plateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    plateInputRef.current?.focus();
  }, []);

  // Cuando cambia a no-FIJO, limpiamos estado de cliente para evitar confusión
  useEffect(() => {
    if (stayType !== "FIJO") {
      setFixedMode("existing");
      setSearchPlate("");
      setSelectedClientId(null);
      setSelectedClientLabel("");
      setClientName("");
      setClientEmail("");
      setClientPhone("");
    }
  }, [stayType]);

  const isFixed = stayType === "FIJO";

  const canSubmit = useMemo(() => {
    if (!plate.trim()) return false;
    if (!isFixed) return true;

    if (fixedMode === "existing") {
      // para FIJO existing: o elegiste cliente, o vas a buscar por patente (y eso setea el cliente)
      return selectedClientId != null;
    }

    // FIJO new: obligatorios
    return Boolean(clientName.trim() && clientEmail.trim() && clientPhone.trim());
  }, [plate, isFixed, fixedMode, selectedClientId, clientName, clientEmail, clientPhone]);

  function parsePlateOrThrow(input: string) {
    return plateSchema.parse(input);
  }

  function resetErrors() {
    setErr(undefined);
  }

  function handleLookupClientByPlate() {
    resetErrors();

    try {
      const parsedSearch = parsePlateOrThrow(searchPlate);
      const res = api.clients.findClientByPlate(parsedSearch);

      if (!res) {
        toast.error("No encontré un cliente con esa patente");
        setSelectedClientId(null);
        setSelectedClientLabel("");
        return;
      }

      setSelectedClientId(res.client.id);
      setSelectedClientLabel(`${res.client.name} · ${res.client.email}`);
      // Si el vehículo existe, podemos setear vehicleType por comodidad
      setVehicleType(res.vehicle.vehicleType);

      toast.success("Cliente encontrado");
    } catch (e: any) {
      const msg = e?.errors?.[0]?.message ?? e?.message ?? "Error";
      setErr(msg);
    }
  }

  function submit() {
    resetErrors();

    try {
      const parsedPlate = parsePlateOrThrow(plate);

      // ---- FIJO: resolver clientId ----
      let clientId: string | undefined = undefined;

      if (isFixed) {
        if (fixedMode === "existing") {
          if (!selectedClientId) {
            throw new Error("Seleccioná un cliente (buscando por patente) o creá uno nuevo");
          }

          clientId = selectedClientId;

          // Intentar agregar la patente al cliente (si ya está asignada al mismo cliente, no debería romper)
          // Si está asignada a otro cliente, el API tiene que tirar error (y lo mostramos).
          try {
            api.clients.addVehicleToClient(clientId, parsedPlate, vehicleType);
          } catch (e: any) {
            const msg = e?.message ?? "Error agregando patente al cliente";
            // Si la patente ya está asignada a ESTE cliente, idealmente no debería fallar.
            // Si falla por “ya asignada a otro cliente”, sí lo mostramos.
            // No podemos distinguir sin inventar, así que mostramos el error.
            throw new Error(msg);
          }
        } else {
          // new
          if (!clientName.trim()) throw new Error("Nombre obligatorio (FIJO)");
          if (!clientEmail.trim()) throw new Error("Email obligatorio (FIJO)");
          if (!clientPhone.trim()) throw new Error("Teléfono obligatorio (FIJO)");

          const created = api.clients.createClient({
            name: clientName,
            email: clientEmail,
            phone: clientPhone,
          });

          clientId = created.id;

          api.clients.addVehicleToClient(clientId, parsedPlate, vehicleType);
        }
      }

      // ---- crear movimiento ----
      api.movements.createMovement({
        plate: parsedPlate,
        stayType,
        vehicleType,
        note,
        createdByUserId: sessionId,
        clientId,
      });

      toast.success("Ingreso registrado");
      nav("/movements?tab=in", { replace: true });
    } catch (e: any) {
      const msg = e?.errors?.[0]?.message ?? e?.message ?? "Error";
      setErr(msg);
      toast.error(msg);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <div className="text-xl font-semibold text-slate-900">Nuevo ingreso</div>
        <div className="text-sm text-slate-600">Formulario rápido</div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {/* Patente: uso input nativo para asegurar ref sin pelearme con tu Input */}
          <label className="block">
            <div className="mb-1 text-sm font-medium text-slate-700">Patente</div>
            <input
              ref={plateInputRef}
              className={[
                "w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2",
                err ? "border-rose-300 focus:ring-rose-200" : "border-slate-200 focus:ring-slate-300",
              ].join(" ")}
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="AAA000 / AA000AA"
              autoFocus
            />
            {err ? <div className="mt-1 text-xs text-rose-700">{err}</div> : null}
          </label>

          <Select
            label="Tipo"
            value={stayType}
            onChange={(e) => setStayType(e.target.value as StayType)}
            options={[
              { value: "ROTATIVO", label: "ROTATIVO" },
              { value: "ESTADIA", label: "ESTADIA" },
              { value: "FIJO", label: "FIJO" },
            ]}
          />

          <Select
            label="Vehículo"
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType)}
            options={[...VEHICLE_OPTIONS]}
          />

          {isFixed ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
              <div className="text-sm font-semibold text-slate-900">Cliente (FIJO)</div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={fixedMode === "existing" ? "primary" : "secondary"}
                  onClick={() => {
                    setFixedMode("existing");
                    setErr(undefined);
                  }}
                >
                  Cliente existente
                </Button>
                <Button
                  type="button"
                  variant={fixedMode === "new" ? "primary" : "secondary"}
                  onClick={() => {
                    setFixedMode("new");
                    setSelectedClientId(null);
                    setSelectedClientLabel("");
                    setErr(undefined);
                  }}
                >
                  Nuevo cliente
                </Button>
              </div>

              {fixedMode === "existing" ? (
                <div className="space-y-2">
                  <Input
                    label="Buscar cliente por patente"
                    value={searchPlate}
                    onChange={(e) => setSearchPlate(e.target.value)}
                    placeholder="AAA000 / AA000AA"
                  />

                  <div className="flex gap-2">
                    <Button type="button" onClick={handleLookupClientByPlate}>
                      Buscar
                    </Button>
                    {selectedClientId ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setSelectedClientId(null);
                          setSelectedClientLabel("");
                        }}
                      >
                        Limpiar
                      </Button>
                    ) : null}
                  </div>

                  {selectedClientId ? (
                    <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
                      <div className="font-semibold text-slate-900">Seleccionado</div>
                      <div className="text-slate-700">{selectedClientLabel}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        Al guardar, se intentará asociar esta patente al cliente (si ya está en otro cliente, falla).
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-600">
                      Tip: buscá por una patente ya asociada para traer al cliente. Si no existe, usá “Nuevo cliente”.
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <Input label="Nombre" value={clientName} onChange={(e) => setClientName(e.target.value)} />
                  <Input label="Email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} />
                  <Input label="Teléfono" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} />
                  <div className="text-xs text-slate-600">
                    Estos datos son obligatorios en FIJO. La patente se agrega al cliente al guardar.
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <Input
            label="Nota (opcional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ej: dejó llave / observaciones"
          />

          <div className="flex gap-2">
            <Button type="submit" disabled={!canSubmit}>
              Guardar
            </Button>
            <Button type="button" variant="secondary" onClick={() => nav("/movements?tab=in")}>
              Cancelar
            </Button>
          </div>

          <div className="text-xs text-slate-500">
            Tip: Enter guarda. Para FIJO, se crea/relaciona cliente y se congela pricingSnapshot.
          </div>
        </form>
      </div>
    </div>
  );
}
