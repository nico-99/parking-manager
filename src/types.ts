export type StayType = "ROTATIVO" | "ESTADIA" | "FIJO";
export type VehicleType = "AUTO" | "MOTO" | "BICI" | "4X4";
export type PaymentMethod = "EFECTIVO" | "TRANSFERENCIA" | "OTRO";

export type Role = "admin" | "employee";

export interface GarageConfig {
  capacity: number;
  pricing: {
    rotativo: { pricePerHourByVehicle: Record<VehicleType, number> };
    estadia: { flatStayPriceByVehicle: Record<VehicleType, number> };
    fijo: { monthlyFixedPriceByVehicle: Record<VehicleType, number> };
  };
  billing: {
    // x días después del vencimiento para re-avisar / escalar
    graceDays: number;
    // intereses (aplicados sobre deuda vencida) - MVP simple
    interest: { enabled: boolean; percentPerDay: number };
  };
}

export interface PricingSnapshot {
  stayType: StayType;
  vehicleType: VehicleType;
  pricePerHour?: number;
  flatStayPrice?: number;
  monthlyFixedPrice?: number;
}

/**
 * Cliente: persona/empresa con múltiples patentes.
 */
export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  active: boolean;
  createdAt: string;
  notes?: string;
}

/**
 * Vehículo asociado a un cliente (múltiples por cliente).
 * La patente debería ser única globalmente.
 */
export interface ClientVehicle {
  id: string;
  clientId: string;
  plate: string;
  vehicleType: VehicleType;
  active: boolean;
  addedAt: string;
}

/**
 * Pago registrado manualmente para un cliente (FIJO).
 * coversFrom/coversTo definen el período de cobertura.
 * monthsCovered permite adelantos (ej: 3 meses).
 */
export interface ClientPayment {
  id: string;
  clientId: string;
  paidAt: string;
  amount: number;

  coversFrom: string;
  coversTo: string;
  monthsCovered: number;

  note?: string;

  // MVP: factura adjunta opcional (ojo: localStorage se llena rápido)
  invoice?: {
    filename: string;
    mime: string;
    dataUrl: string;
  };
}

export interface Movement {
  id: string;
  plate: string;
  stayType: StayType;
  vehicleType: VehicleType;

  checkInAt: string;
  checkOutAt?: string;
  status: "IN" | "OUT";

  note?: string;
  pricingSnapshot: PricingSnapshot;

  amountCalculated?: number;
  amountPaid?: number;
  paymentMethod?: PaymentMethod;

  // Para FIJO: link al cliente (opcional para no romper históricos, pero lo vamos a usar)
  clientId?: string;

  createdByUserId: string;
}

export interface CashSession {
  id: string;
  openedAt: string;
  closedAt?: string;
  openingAmount: number;
  closingAmount?: number;
  expectedTotal?: number;
  difference?: number;
  openedByUserId: string;
  closedByUserId?: string;
}

export interface UserSession {
  id: string;
  email: string;
  role: Role;
}

export type ExpenseCategory =
  | "IMPUESTOS"
  | "SUELDOS"
  | "SERVICIOS"
  | "ALQUILER"
  | "MANTENIMIENTO"
  | "PROVEEDORES"
  | "OTROS";

export interface Expense {
  id: string;
  date: string; // ISO
  category: ExpenseCategory;
  amount: number;
  note?: string;
  createdByUserId: string;
}

