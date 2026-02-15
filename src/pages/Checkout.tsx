import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { Select } from "../components/Select";
import type { PaymentMethod } from "../types";
import { formatDateTime, humanDurationFromMinutes } from "../lib/time";
import { calculateAmount } from "../lib/pricing";

export function Checkout() {
  const nav = useNavigate();
  const { id } = useParams();

  const session = api.auth.getSession();
  React.useEffect(() => {
    if (!session) nav("/login", { replace: true });
  }, [session, nav]);

  const movement = id ? api.movements.getMovement(id) : null;

  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>("EFECTIVO");
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  // 🚫 FIJO no egresa: rebote UX (aunque API ya lo bloquee)
  React.useEffect(() => {
    if (!movement) return;
    if (movement.stayType === "FIJO") {
      toast.error("Los FIJOS no egresan. Se dan de baja desde Clientes.");
      nav("/movements?tab=in", { replace: true });
    }
  }, [movement, nav]);

  if (!session) return null;

  if (!movement) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        Movimiento no encontrado.
        <div className="mt-3">
          <Button variant="secondary" onClick={() => nav("/movements?tab=in")}>
            Volver
          </Button>
        </div>
      </div>
    );
  }

  // Si es FIJO, el effect ya redirige. Este return evita flash.
  if (movement.stayType === "FIJO") return null;

  if (movement.status !== "IN") {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        Este movimiento ya egresó.
        <div className="mt-3">
          <Button variant="secondary" onClick={() => nav("/movements?tab=out")}>
            Volver
          </Button>
        </div>
      </div>
    );
  }

  const calc = calculateAmount(movement, new Date().toISOString());

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <div className="text-xl font-semibold text-slate-900">Egreso</div>
        <div className="text-sm text-slate-600">Confirmación de checkout</div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs text-slate-500">Patente</div>
            <div className="font-semibold text-slate-900">{movement.plate}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Tipo</div>
            <div className="font-medium text-slate-900">{movement.stayType}</div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Hora entrada</div>
            <div className="text-slate-900">{formatDateTime(movement.checkInAt)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Duración</div>
            <div className="text-slate-900">{humanDurationFromMinutes(calc.minutes)}</div>
          </div>

          <div className="col-span-2">
            <div className="text-xs text-slate-500">Tarifa aplicada (snapshot)</div>
            <div className="text-slate-900">
              {movement.pricingSnapshot.stayType === "ROTATIVO" && (
                <>Rotativo: $ {movement.pricingSnapshot.pricePerHour?.toLocaleString() ?? 0} / hora (mín. 1 hora)</>
              )}
              {movement.pricingSnapshot.stayType === "ESTADIA" && (
                <>Estadía: $ {movement.pricingSnapshot.flatStayPrice?.toLocaleString() ?? 0} fijo</>
              )}
            </div>
          </div>

          <div className="col-span-2 rounded-lg bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Monto calculado</div>
            <div className="text-2xl font-semibold text-slate-900">$ {calc.amount.toLocaleString()}</div>
          </div>
        </div>

        <Select
          label="Medio de pago"
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
          options={[
            { value: "EFECTIVO", label: "EFECTIVO" },
            { value: "TRANSFERENCIA", label: "TRANSFERENCIA" },
            { value: "OTRO", label: "OTRO" },
          ]}
        />

        <div className="flex gap-2">
          <Button onClick={() => setConfirmOpen(true)}>Confirmar egreso</Button>
          <Button variant="secondary" onClick={() => nav("/movements?tab=in")}>
            Cancelar
          </Button>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        title="Confirmar egreso"
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          try {
            api.movements.checkoutMovement(movement.id, paymentMethod);
            toast.success("Egreso registrado");
            nav("/movements?tab=in", { replace: true });
          } catch (e: any) {
            toast.error(e?.message ?? "Error");
          } finally {
            setConfirmOpen(false);
          }
        }}
        confirmText="Sí, egresar"
      >
        Se registrará la salida y el pago como <b>{paymentMethod}</b>.
      </Modal>
    </div>
  );
}
