import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import type { GarageConfig, VehicleType } from "../types";
import { parseNumber } from "../lib/validation";

const VEHICLES: VehicleType[] = ["BICI", "MOTO", "AUTO", "4X4"];

function cloneConfig(cfg: GarageConfig): GarageConfig {
  return JSON.parse(JSON.stringify(cfg)) as GarageConfig;
}

export function Settings() {
  const initial = api.config.getConfig();

  // inputs como string para no pelearte con el user tipeando
  const [capacity, setCapacity] = useState(String(initial.capacity));

  const [rotativo, setRotativo] = useState<Record<VehicleType, string>>(() => {
    const r = initial.pricing.rotativo.pricePerHourByVehicle;
    return {
      BICI: String(r.BICI ?? 0),
      MOTO: String(r.MOTO ?? 0),
      AUTO: String(r.AUTO ?? 0),
      "4X4": String(r["4X4"] ?? 0),
    };
  });

  const [estadia, setEstadia] = useState<Record<VehicleType, string>>(() => {
    const e = initial.pricing.estadia.flatStayPriceByVehicle;
    return {
      BICI: String(e.BICI ?? 0),
      MOTO: String(e.MOTO ?? 0),
      AUTO: String(e.AUTO ?? 0),
      "4X4": String(e["4X4"] ?? 0),
    };
  });

  const [fijo, setFijo] = useState<Record<VehicleType, string>>(() => {
    const f = initial.pricing.fijo.monthlyFixedPriceByVehicle;
    return {
      BICI: String(f.BICI ?? 0),
      MOTO: String(f.MOTO ?? 0),
      AUTO: String(f.AUTO ?? 0),
      "4X4": String(f["4X4"] ?? 0),
    };
  });

  const hasChanges = useMemo(() => {
    // comparación simple (string) vs config guardada
    const current = api.config.getConfig();
    return (
      String(current.capacity) !== capacity ||
      VEHICLES.some((v) => String(current.pricing.rotativo.pricePerHourByVehicle[v] ?? 0) !== rotativo[v]) ||
      VEHICLES.some((v) => String(current.pricing.estadia.flatStayPriceByVehicle[v] ?? 0) !== estadia[v]) ||
      VEHICLES.some((v) => String(current.pricing.fijo.monthlyFixedPriceByVehicle[v] ?? 0) !== fijo[v])
    );
  }, [capacity, rotativo, estadia, fijo]);

  function save() {
    const cap = parseNumber(capacity);
    if (cap == null || !Number.isInteger(cap) || cap <= 0) {
      toast.error("Capacidad debe ser entero > 0");
      return;
    }

    const rotParsed: Partial<Record<VehicleType, number>> = {};
    const estParsed: Partial<Record<VehicleType, number>> = {};
    const fijoParsed: Partial<Record<VehicleType, number>> = {};

    for (const v of VEHICLES) {
      const r = parseNumber(rotativo[v]);
      const e = parseNumber(estadia[v]);
      const f = parseNumber(fijo[v]);

      if (r == null || r < 0) {
        toast.error(`Rotativo inválido para ${v} (>= 0)`);
        return;
      }
      if (e == null || e < 0) {
        toast.error(`Estadía inválida para ${v} (>= 0)`);
        return;
      }
      if (f == null || f < 0) {
        toast.error(`Fijo inválido para ${v} (>= 0)`);
        return;
      }

      rotParsed[v] = r;
      estParsed[v] = e;
      fijoParsed[v] = f;
    }

    const current = api.config.getConfig();

    const cfg: GarageConfig = {
    capacity: cap,
    pricing: {
        rotativo: { pricePerHourByVehicle: rotParsed as Record<VehicleType, number> },
        estadia: { flatStayPriceByVehicle: estParsed as Record<VehicleType, number> },
        fijo: { monthlyFixedPriceByVehicle: fijoParsed as Record<VehicleType, number> },
    },
    billing: current.billing,
    };


    api.config.saveConfig(cfg);
    toast.success("Configuración guardada");
  }

  function restore() {
    api.config.restoreDefaults();
    const cfg = api.config.getConfig();

    setCapacity(String(cfg.capacity));

    setRotativo({
      BICI: String(cfg.pricing.rotativo.pricePerHourByVehicle.BICI ?? 0),
      MOTO: String(cfg.pricing.rotativo.pricePerHourByVehicle.MOTO ?? 0),
      AUTO: String(cfg.pricing.rotativo.pricePerHourByVehicle.AUTO ?? 0),
      "4X4": String(cfg.pricing.rotativo.pricePerHourByVehicle["4X4"] ?? 0),
    });

    setEstadia({
      BICI: String(cfg.pricing.estadia.flatStayPriceByVehicle.BICI ?? 0),
      MOTO: String(cfg.pricing.estadia.flatStayPriceByVehicle.MOTO ?? 0),
      AUTO: String(cfg.pricing.estadia.flatStayPriceByVehicle.AUTO ?? 0),
      "4X4": String(cfg.pricing.estadia.flatStayPriceByVehicle["4X4"] ?? 0),
    });

    setFijo({
      BICI: String(cfg.pricing.fijo.monthlyFixedPriceByVehicle.BICI ?? 0),
      MOTO: String(cfg.pricing.fijo.monthlyFixedPriceByVehicle.MOTO ?? 0),
      AUTO: String(cfg.pricing.fijo.monthlyFixedPriceByVehicle.AUTO ?? 0),
      "4X4": String(cfg.pricing.fijo.monthlyFixedPriceByVehicle["4X4"] ?? 0),
    });

    toast.success("Defaults restaurados");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <div className="text-xl font-semibold text-slate-900">Configuración</div>
        <div className="text-sm text-slate-600">Capacidad y tarifas por vehículo</div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <Input
          label="Capacidad del garaje"
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          inputMode="numeric"
        />

        {/* Rotativo */}
        <div className="space-y-2">
          <div className="font-semibold text-slate-900">Rotativo (precio por hora)</div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            {VEHICLES.map((v) => (
              <Input
                key={"rot_" + v}
                label={v}
                value={rotativo[v]}
                onChange={(e) => setRotativo((prev) => ({ ...prev, [v]: e.target.value }))}
                inputMode="numeric"
              />
            ))}
          </div>
        </div>

        {/* Estadía */}
        <div className="space-y-2">
          <div className="font-semibold text-slate-900">Estadía (precio fijo)</div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            {VEHICLES.map((v) => (
              <Input
                key={"est_" + v}
                label={v}
                value={estadia[v]}
                onChange={(e) => setEstadia((prev) => ({ ...prev, [v]: e.target.value }))}
                inputMode="numeric"
              />
            ))}
          </div>
        </div>

        {/* Fijo */}
        <div className="space-y-2">
          <div className="font-semibold text-slate-900">Fijo (mensual, informativo)</div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            {VEHICLES.map((v) => (
              <Input
                key={"fijo_" + v}
                label={v}
                value={fijo[v]}
                onChange={(e) => setFijo((prev) => ({ ...prev, [v]: e.target.value }))}
                inputMode="numeric"
              />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={!hasChanges}>
            Guardar
          </Button>
          <Button variant="secondary" onClick={restore}>
            Restaurar defaults
          </Button>
        </div>

        <div className="text-xs text-slate-500">
          Nota: las tarifas se “congelan” en cada ingreso vía pricingSnapshot, así no cambia un cálculo retroactivo.
        </div>
      </div>
    </div>
  );
}
