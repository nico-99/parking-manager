import { z } from "zod";

export function normalizePlate(input: string) {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

// Patentes válidas: AAA000 o AA000AA (A-Z excluye Ñ automáticamente)
const plateRegex = /^([A-Z]{3}\d{3}|[A-Z]{2}\d{3}[A-Z]{2})$/;

export const plateSchema = z
  .string()
  .transform((v) => normalizePlate(v))
  .refine(
    (v) => plateRegex.test(v),
    "Patente inválida. Formatos válidos: AAA000 o AA000AA (sin ñ)."
  );

// Si ya tenés number (ej. cálculo interno)
export const positiveNumberSchema = z
  .number()
  .refine((n) => Number.isFinite(n) && n >= 0, "Debe ser un número >= 0");

export const capacitySchema = z
  .number()
  .int("Debe ser entero")
  .refine((n) => n > 0, "Capacidad debe ser > 0");

// Para inputs de forms (string -> number)
export const positiveNumberFromInput = z
  .coerce
  .number()
  .refine((n) => Number.isFinite(n) && n >= 0, "Debe ser un número >= 0");

export const capacityFromInput = z
  .coerce
  .number()
  .int("Debe ser entero")
  .refine((n) => n > 0, "Capacidad debe ser > 0");

export function parseNumber(input: string): number | null {
  const n = Number(input);
  if (!Number.isFinite(n)) return null;
  return n;
}