import type { Movement, PricingSnapshot, StayType, VehicleType } from "../types";
import { minutesBetween } from "./time";

export function snapshotFromConfig(
  stayType: StayType,
  vehicleType: VehicleType,
  config: {
    pricing: {
      rotativo: { pricePerHourByVehicle: Record<VehicleType, number> };
      estadia: { flatStayPriceByVehicle: Record<VehicleType, number> };
      fijo: { monthlyFixedPriceByVehicle: Record<VehicleType, number> };
    };
  }
): PricingSnapshot {
  if (stayType === "ROTATIVO") {
    return {
      stayType,
      vehicleType,
      pricePerHour: config.pricing.rotativo.pricePerHourByVehicle[vehicleType] ?? 0,
    };
  }
  if (stayType === "ESTADIA") {
    return {
      stayType,
      vehicleType,
      flatStayPrice: config.pricing.estadia.flatStayPriceByVehicle[vehicleType] ?? 0,
    };
  }
  return {
    stayType,
    vehicleType,
    monthlyFixedPrice: config.pricing.fijo.monthlyFixedPriceByVehicle[vehicleType] ?? 0,
  };
}

export function calculateAmount(
  movement: Movement,
  endISO: string
): { minutes: number; amount: number; hoursBilled: number } {
  const mins = minutesBetween(movement.checkInAt, endISO);
  const s = movement.pricingSnapshot;

  if (s.stayType === "ROTATIVO") {
    const p = s.pricePerHour ?? 0;
    const hours = Math.max(1, Math.ceil(mins / 60));
    return { minutes: mins, amount: hours * p, hoursBilled: hours };
  }

  if (s.stayType === "ESTADIA") {
    const flat = s.flatStayPrice ?? 0;
    return { minutes: mins, amount: flat, hoursBilled: 0 };
  }

  return { minutes: mins, amount: 0, hoursBilled: 0 };
}
