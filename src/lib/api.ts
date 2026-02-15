import type {
  Client,
  ClientPayment,
  ClientVehicle,
  Expense,
  ExpenseCategory,
  GarageConfig,
  Movement,
  PaymentMethod,
  PricingSnapshot,
  StayType,
  UserSession,
  VehicleType,
} from "../types";
import { getJSON, isStorageEmpty, removeKey, safeId, setJSON } from "./storage";
import { nowISO } from "./time";
import { snapshotFromConfig, calculateAmount } from "./pricing";

const KEYS = {
  session: "pc_session",
  config: "pc_config",
  movements: "pc_movements",

  clients: "pc_clients",
  clientVehicles: "pc_clientVehicles",
  clientPayments: "pc_clientPayments",

  expenses: "pc_expenses",

  seeded: "pc_seeded_v4_economy",
};

const DEFAULT_CONFIG: GarageConfig = {
  capacity: 80,
  pricing: {
    rotativo: {
      pricePerHourByVehicle: { BICI: 2500, MOTO: 3500, AUTO: 5000, "4X4": 6500 },
    },
    estadia: {
      flatStayPriceByVehicle: { BICI: 12000, MOTO: 18000, AUTO: 25000, "4X4": 32000 },
    },
    fijo: {
      monthlyFixedPriceByVehicle: { BICI: 60000, MOTO: 90000, AUTO: 120000, "4X4": 150000 },
    },
  },
  billing: {
    graceDays: 5,
    interest: { enabled: false, percentPerDay: 0 },
  },
};

function seedIfNeeded() {
  const mustSeed =
    localStorage.getItem(KEYS.seeded) == null ||
    isStorageEmpty([
      KEYS.config,
      KEYS.movements,
      KEYS.clients,
      KEYS.clientVehicles,
      KEYS.clientPayments,
      KEYS.expenses,
    ]);

  if (!mustSeed) return;

  setJSON(KEYS.config, DEFAULT_CONFIG);
  setJSON(KEYS.expenses, []);

  const demoEmployeeId = "demo_employee";

  const now = new Date();
  const iso = (d: Date) => d.toISOString();

  // --- Clientes demo ---
  const c1: Client = {
    id: safeId("cli"),
    name: "Supermercado Centro SA",
    email: "contacto@super-centro.test",
    phone: "+54 11 5555-1111",
    active: true,
    createdAt: nowISO(),
  };

  const c2: Client = {
    id: safeId("cli"),
    name: "Juan Pérez",
    email: "juan.perez@test.com",
    phone: "+54 11 5555-2222",
    active: true,
    createdAt: nowISO(),
  };

  const vehicles: ClientVehicle[] = [
    {
      id: safeId("cveh"),
      clientId: c1.id,
      plate: "AAA000",
      vehicleType: "AUTO",
      active: true,
      addedAt: nowISO(),
    },
    {
      id: safeId("cveh"),
      clientId: c1.id,
      plate: "AA000AA",
      vehicleType: "4X4",
      active: true,
      addedAt: nowISO(),
    },
    {
      id: safeId("cveh"),
      clientId: c2.id,
      plate: "BBB111",
      vehicleType: "MOTO",
      active: true,
      addedAt: nowISO(),
    },
  ];

  setJSON(KEYS.clients, [c1, c2]);
  setJSON(KEYS.clientVehicles, vehicles);

  // --- Pagos demo ---
  const p1: ClientPayment = {
    id: safeId("pay"),
    clientId: c1.id,
    paidAt: iso(new Date(now.getTime() - 10 * 24 * 60 * 60000)),
    amount: 120000,
    monthsCovered: 1,
    coversFrom: iso(new Date(now.getTime() - 10 * 24 * 60 * 60000)),
    coversTo: iso(new Date(now.getTime() + 20 * 24 * 60 * 60000)),
    note: "Pago mensual",
  };

  const p2: ClientPayment = {
    id: safeId("pay"),
    clientId: c2.id,
    paidAt: iso(new Date(now.getTime() - 40 * 24 * 60 * 60000)),
    amount: 180000,
    monthsCovered: 2,
    coversFrom: iso(new Date(now.getTime() - 40 * 24 * 60 * 60000)),
    coversTo: iso(new Date(now.getTime() + 20 * 24 * 60 * 60000)),
    note: "Pago adelantado 2 meses",
  };

  setJSON(KEYS.clientPayments, [p1, p2]);

  // --- Movimientos demo ---
  const inMovements: Movement[] = [
    {
      id: safeId("mov"),
      plate: "CCC222",
      stayType: "ROTATIVO",
      vehicleType: "AUTO",
      checkInAt: iso(new Date(now.getTime() - 22 * 60000)),
      status: "IN",
      pricingSnapshot: { stayType: "ROTATIVO", vehicleType: "AUTO", pricePerHour: 5000 },
      createdByUserId: demoEmployeeId,
    },
    {
      id: safeId("mov"),
      plate: "DDD333",
      stayType: "ESTADIA",
      vehicleType: "MOTO",
      checkInAt: iso(new Date(now.getTime() - 3 * 60 * 60000)),
      status: "IN",
      pricingSnapshot: { stayType: "ESTADIA", vehicleType: "MOTO", flatStayPrice: 18000 },
      createdByUserId: demoEmployeeId,
    },
    {
      id: safeId("mov"),
      plate: "EEE444",
      stayType: "ROTATIVO",
      vehicleType: "BICI",
      checkInAt: iso(new Date(now.getTime() - 95 * 60000)),
      status: "IN",
      pricingSnapshot: { stayType: "ROTATIVO", vehicleType: "BICI", pricePerHour: 2500 },
      createdByUserId: demoEmployeeId,
    },
  ];

  const outMovements: Movement[] = Array.from({ length: 5 }).map((_, i) => {
    const vehicleType: VehicleType =
      i % 4 === 0 ? "BICI" : i % 4 === 1 ? "MOTO" : i % 4 === 2 ? "AUTO" : "4X4";

    const checkIn = new Date(now.getTime() - (8 + i * 3) * 60 * 60000);
    const checkOut = new Date(checkIn.getTime() + (70 + i * 25) * 60000);
    const stayType: StayType = i % 2 === 0 ? "ROTATIVO" : "ESTADIA";

    const pricingSnapshot: PricingSnapshot =
      stayType === "ROTATIVO"
        ? {
            stayType,
            vehicleType,
            pricePerHour: DEFAULT_CONFIG.pricing.rotativo.pricePerHourByVehicle[vehicleType] ?? 0,
          }
        : {
            stayType,
            vehicleType,
            flatStayPrice: DEFAULT_CONFIG.pricing.estadia.flatStayPriceByVehicle[vehicleType] ?? 0,
          };

    const base: Movement = {
      id: safeId("mov"),
      plate: i % 2 === 0 ? `AA${100 + i}AA` : `BBB${100 + i}`,
      stayType,
      vehicleType,
      checkInAt: iso(checkIn),
      checkOutAt: iso(checkOut),
      status: "OUT",
      pricingSnapshot,
      createdByUserId: demoEmployeeId,
    };

    const calc = calculateAmount(base, base.checkOutAt!);

    return {
      ...base,
      amountCalculated: calc.amount,
      amountPaid: calc.amount,
      paymentMethod: i % 3 === 0 ? "EFECTIVO" : i % 3 === 1 ? "TRANSFERENCIA" : "OTRO",
    };
  });

  setJSON(KEYS.movements, [...inMovements, ...outMovements]);

  localStorage.setItem(KEYS.seeded, "1");
}

seedIfNeeded();

function roleFromEmail(email: string): UserSession["role"] {
  const e = email.toLowerCase();
  if (e.includes("admin")) return "admin";
  return "employee";
}

function assertAdmin() {
  const s = api.auth.getSession();
  if (!s) throw new Error("No autenticado");
  if (s.role !== "admin") throw new Error("No autorizado");
}

function assertAuth() {
  const s = api.auth.getSession();
  if (!s) throw new Error("No autenticado");
  return s;
}

function normalizePlate(input: string) {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

// Cobertura FIJO: 30 días * meses (se usa en registerPayment)
function addDaysISO(isoDate: string, days: number) {
  const t = new Date(isoDate).getTime();
  return new Date(t + days * 24 * 60 * 60000).toISOString();
}

type PlateStatus = "ACTIVE" | "INACTIVE" | "NONE";

// ---------- helpers de fechas ----------
function monthBounds(year: number, month1to12: number) {
  const start = new Date(Date.UTC(year, month1to12 - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month1to12, 1, 0, 0, 0, 0)); // exclusivo
  return { startMs: start.getTime(), endMs: end.getTime() };
}
function dayBounds(dateISO: string) {
  // dateISO puede venir "YYYY-MM-DD" o ISO completo
  const d = dateISO.length >= 10 ? dateISO.slice(0, 10) : dateISO;
  const start = new Date(d + "T00:00:00.000Z");
  const end = new Date(d + "T23:59:59.999Z");
  return { startMs: start.getTime(), endMs: end.getTime() };
}
function toDateKey(isoString: string) {
  return isoString.slice(0, 10);
}

// ---------- Accesos raw (sin permisos) ----------
function readClientsRaw(): Client[] {
  return getJSON<Client[]>(KEYS.clients, []);
}
function readClientVehiclesRaw(): ClientVehicle[] {
  return getJSON<ClientVehicle[]>(KEYS.clientVehicles, []);
}
function readPaymentsRaw(): ClientPayment[] {
  return getJSON<ClientPayment[]>(KEYS.clientPayments, []);
}
function readExpensesRaw(): Expense[] {
  return getJSON<Expense[]>(KEYS.expenses, []);
}

export const api = {
  auth: {
    login(email: string, password: string): UserSession {
      if (!email.trim() || !password.trim()) throw new Error("Email y password son obligatorios");

      const session: UserSession = {
        id: safeId("usr"),
        email: email.trim(),
        role: roleFromEmail(email),
      };

      setJSON(KEYS.session, session);
      return session;
    },
    logout() {
      removeKey(KEYS.session);
    },
    getSession(): UserSession | null {
      return getJSON<UserSession | null>(KEYS.session, null);
    },
  },

  config: {
    getConfig(): GarageConfig {
      return getJSON<GarageConfig>(KEYS.config, DEFAULT_CONFIG);
    },
    saveConfig(config: GarageConfig) {
      setJSON(KEYS.config, config);
    },
    restoreDefaults() {
      setJSON(KEYS.config, DEFAULT_CONFIG);
    },
  },

  movements: {
    listMovements(): Movement[] {
      return getJSON<Movement[]>(KEYS.movements, []);
    },

    getMovement(id: string): Movement | null {
      return api.movements.listMovements().find((m) => m.id === id) ?? null;
    },

    createMovement(data: {
      plate: string;
      stayType: StayType;
      vehicleType: VehicleType;
      note?: string;
      createdByUserId: string;
      clientId?: string; // FIJO
    }): Movement {
      const cfg = api.config.getConfig();

      if (data.stayType === "FIJO" && !data.clientId) {
        throw new Error("Movimiento FIJO requiere cliente");
      }

      const movement: Movement = {
        id: safeId("mov"),
        plate: normalizePlate(data.plate),
        stayType: data.stayType,
        vehicleType: data.vehicleType,
        note: data.note?.trim() ? data.note.trim() : undefined,
        checkInAt: nowISO(),
        status: "IN",
        pricingSnapshot: snapshotFromConfig(data.stayType, data.vehicleType, cfg),
        createdByUserId: data.createdByUserId,
        clientId: data.clientId,
      };

      const all = api.movements.listMovements();
      setJSON(KEYS.movements, [movement, ...all]);
      return movement;
    },

    updateVehicleType(id: string, vehicleType: VehicleType): Movement {
      const all = api.movements.listMovements();
      const idx = all.findIndex((m) => m.id === id);
      if (idx < 0) throw new Error("Movimiento no encontrado");

      const m = all[idx];
      if (m.status !== "IN") throw new Error("Solo se puede editar un movimiento IN");

      const cfg = api.config.getConfig();

      const updated: Movement = {
        ...m,
        vehicleType,
        pricingSnapshot: snapshotFromConfig(m.stayType, vehicleType, cfg),
      };

      const next = [...all];
      next[idx] = updated;
      setJSON(KEYS.movements, next);
      return updated;
    },

    checkoutMovement(id: string, paymentMethod: PaymentMethod): Movement {
      const all = api.movements.listMovements();
      const idx = all.findIndex((m) => m.id === id);
      if (idx < 0) throw new Error("Movimiento no encontrado");

      const m = all[idx];
      if (m.status !== "IN") throw new Error("Ese movimiento ya egresó");

      if (m.stayType === "FIJO") {
        throw new Error("Un FIJO no egresa. Debe darse de baja desde Clientes.");
      }

      const checkOutAt = nowISO();
      const calc = calculateAmount(m, checkOutAt);

      const updated: Movement = {
        ...m,
        status: "OUT",
        checkOutAt,
        amountCalculated: calc.amount,
        amountPaid: calc.amount,
        paymentMethod,
      };

      const next = [...all];
      next[idx] = updated;
      setJSON(KEYS.movements, next);
      return updated;
    },
  },

  // --- CLIENTES ---
  clients: {
    // Admin: vista/listados
    listClients(): Client[] {
      assertAdmin();
      return readClientsRaw();
    },

    listClientVehicles(): ClientVehicle[] {
      assertAdmin();
      return readClientVehiclesRaw();
    },

    getClient(id: string): Client | null {
      assertAdmin();
      return api.clients.listClients().find((c) => c.id === id) ?? null;
    },

    getClientVehicles(clientId: string): ClientVehicle[] {
      assertAdmin();
      return api.clients.listClientVehicles().filter((v) => v.clientId === clientId && v.active);
    },

    // Auth (admin o employee): flujo FIJO desde NewEntry
    findClientByPlate(plate: string): { client: Client; vehicle: ClientVehicle } | null {
      assertAuth();

      const p = normalizePlate(plate);
      const vs = readClientVehiclesRaw();
      const v = vs.find((x) => x.plate === p);
      if (!v) return null;

      const cs = readClientsRaw();
      const c = cs.find((x) => x.id === v.clientId) ?? null;
      if (!c) return null;

      return { client: c, vehicle: v };
    },

    getPlateStatus(plate: string): PlateStatus {
      assertAuth();

      const p = normalizePlate(plate);
      const vs = readClientVehiclesRaw();

      const v = vs.find((x) => x.plate === p);
      if (!v) return "NONE";
      return v.active ? "ACTIVE" : "INACTIVE";
    },

    getPlateStatusMap(plates: string[]): Record<string, PlateStatus> {
      assertAuth();

      const vs = readClientVehiclesRaw();
      const map: Record<string, PlateStatus> = {};

      for (const raw of plates) {
        const p = normalizePlate(raw);
        const v = vs.find((x) => x.plate === p);
        map[p] = !v ? "NONE" : v.active ? "ACTIVE" : "INACTIVE";
      }

      return map;
    },

    createClient(data: { name: string; email: string; phone: string; notes?: string }): Client {
      assertAuth();

      const client: Client = {
        id: safeId("cli"),
        name: data.name.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        active: true,
        createdAt: nowISO(),
        notes: data.notes?.trim() ? data.notes.trim() : undefined,
      };

      const all = readClientsRaw();
      setJSON(KEYS.clients, [client, ...all]);
      return client;
    },

    updateClient(id: string, patch: Partial<Pick<Client, "name" | "email" | "phone" | "active" | "notes">>): Client {
      assertAdmin();
      assertAuth();

      const all = readClientsRaw();
      const idx = all.findIndex((c) => c.id === id);
      if (idx < 0) throw new Error("Cliente no encontrado");

      const updated: Client = {
        ...all[idx],
        ...patch,
        name: patch.name != null ? patch.name.trim() : all[idx].name,
        email: patch.email != null ? patch.email.trim() : all[idx].email,
        phone: patch.phone != null ? patch.phone.trim() : all[idx].phone,
        notes: patch.notes != null ? (patch.notes.trim() ? patch.notes.trim() : undefined) : all[idx].notes,
      };

      const next = [...all];
      next[idx] = updated;
      setJSON(KEYS.clients, next);
      return updated;
    },

    addVehicleToClient(clientId: string, plate: string, vehicleType: VehicleType): ClientVehicle {
      assertAuth();

      const p = normalizePlate(plate);

      const cs = readClientsRaw();
      if (!cs.some((c) => c.id === clientId)) throw new Error("Cliente no encontrado");

      const allVehicles = readClientVehiclesRaw();

      const existingAny = allVehicles.find((v) => v.plate === p);
      if (existingAny && existingAny.clientId !== clientId) {
        throw new Error("Esa patente ya está asignada a otro cliente");
      }

      if (existingAny && existingAny.clientId === clientId) {
        const updated: ClientVehicle = {
          ...existingAny,
          active: true,
          vehicleType,
          addedAt: nowISO(),
        };

        const next = allVehicles.map((v) => (v.id === existingAny.id ? updated : v));
        setJSON(KEYS.clientVehicles, next);
        return updated;
      }

      const v: ClientVehicle = {
        id: safeId("cveh"),
        clientId,
        plate: p,
        vehicleType,
        active: true,
        addedAt: nowISO(),
      };

      setJSON(KEYS.clientVehicles, [v, ...allVehicles]);
      return v;
    },

    removeVehicle(vehicleId: string): ClientVehicle {
      assertAdmin();

      const all = readClientVehiclesRaw();
      const idx = all.findIndex((v) => v.id === vehicleId);
      if (idx < 0) throw new Error("Vehículo no encontrado");

      const updated: ClientVehicle = { ...all[idx], active: false };
      const next = [...all];
      next[idx] = updated;
      setJSON(KEYS.clientVehicles, next);
      return updated;
    },
  },

  // --- PAGOS (solo admin) ---
  payments: {
    listPayments(): ClientPayment[] {
      assertAdmin();
      return readPaymentsRaw();
    },

    listPaymentsForClient(clientId: string): ClientPayment[] {
      assertAdmin();
      return api.payments
        .listPayments()
        .filter((p) => p.clientId === clientId)
        .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());
    },

    getPaidThrough(clientId: string): string | null {
      assertAdmin();
      const ps = api.payments.listPaymentsForClient(clientId);
      if (ps.length === 0) return null;

      let max = ps[0].coversTo;
      for (const p of ps) {
        if (new Date(p.coversTo).getTime() > new Date(max).getTime()) max = p.coversTo;
      }
      return max;
    },

    canRegisterPayment(clientId: string): boolean {
      assertAdmin();
      const paidThrough = api.payments.getPaidThrough(clientId);
      if (!paidThrough) return true;

      const nextEligible = new Date(paidThrough).getTime() + 30 * 24 * 60 * 60000;
      return Date.now() >= nextEligible;
    },

    registerPayment(data: {
      clientId: string;
      amount: number;
      monthsCovered: number;
      note?: string;
      invoice?: ClientPayment["invoice"];
    }): ClientPayment {
      assertAdmin();

      if (!Number.isFinite(data.amount) || data.amount <= 0) throw new Error("Monto inválido");
      if (!Number.isInteger(data.monthsCovered) || data.monthsCovered <= 0) throw new Error("Meses inválidos");

      const paidThrough = api.payments.getPaidThrough(data.clientId);

      const coversFrom = paidThrough ? paidThrough : nowISO();
      const coversTo = addDaysISO(coversFrom, 30 * data.monthsCovered);

      const p: ClientPayment = {
        id: safeId("pay"),
        clientId: data.clientId,
        paidAt: nowISO(),
        amount: data.amount,
        monthsCovered: data.monthsCovered,
        coversFrom,
        coversTo,
        note: data.note?.trim() ? data.note.trim() : undefined,
        invoice: data.invoice,
      };

      const all = api.payments.listPayments();
      setJSON(KEYS.clientPayments, [p, ...all]);
      return p;
    },
  },

  // --- GASTOS (solo admin) ---
  expenses: {
    listExpenses(): Expense[] {
      assertAdmin();
      return readExpensesRaw().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    },

    addExpense(data: { date: string; category: ExpenseCategory; amount: number; note?: string }): Expense {
      const s = assertAuth();
      if (s.role !== "admin") throw new Error("No autorizado");

      const amt = Number(data.amount);
      if (!Number.isFinite(amt) || amt <= 0) throw new Error("Monto inválido");

      const isoDate = data.date.length === 10 ? data.date + "T00:00:00.000Z" : data.date;

      const exp: Expense = {
        id: safeId("exp"),
        date: isoDate,
        category: data.category,
        amount: amt,
        note: data.note?.trim() ? data.note.trim() : undefined,
        createdByUserId: s.id,
      };

      const all = readExpensesRaw();
      setJSON(KEYS.expenses, [exp, ...all]);
      return exp;
    },

    deleteExpense(id: string) {
      assertAdmin();
      const all = readExpensesRaw();
      setJSON(
        KEYS.expenses,
        all.filter((e) => e.id !== id)
      );
    },
  },

  // --- ECONOMÍA (solo admin) ---
  economy: {
    getFixedMonthlySummary(year: number, month1to12: number) {
      assertAdmin();

      const cfg = api.config.getConfig();
      const { startMs, endMs } = monthBounds(year, month1to12);

      const clients = readClientsRaw().filter((c) => c.active);
      const activeClientIds = new Set(clients.map((c) => c.id));

      const vehicles = readClientVehiclesRaw().filter((v) => v.active && activeClientIds.has(v.clientId));

      const expectedTotal = vehicles.reduce((acc, v) => {
        const price = cfg.pricing.fijo.monthlyFixedPriceByVehicle[v.vehicleType] ?? 0;
        return acc + price;
      }, 0);

      const payments = readPaymentsRaw().filter((p) => {
        const t = new Date(p.paidAt).getTime();
        return t >= startMs && t < endMs && activeClientIds.has(p.clientId);
      });

      const paidTotal = payments.reduce((acc, p) => acc + (p.amount ?? 0), 0);

      const pendingTotal = Math.max(0, expectedTotal - paidTotal);
      const creditTotal = Math.max(0, paidTotal - expectedTotal);

      return {
        expectedTotal,
        paidTotal,
        pendingTotal,
        creditTotal,
        activeVehiclesCount: vehicles.length,
        activeClientsCount: clients.length,
      };
    },

    getVariableIncomeForDay(dateISO: string) {
      assertAdmin();
      const { startMs, endMs } = dayBounds(dateISO);

      const outs = api.movements
        .listMovements()
        .filter((m) => m.status === "OUT" && m.stayType !== "FIJO" && m.checkOutAt);

      const dayOuts = outs.filter((m) => {
        const t = new Date(m.checkOutAt!).getTime();
        return t >= startMs && t <= endMs;
      });

      const total = dayOuts.reduce((acc, m) => acc + (m.amountPaid ?? m.amountCalculated ?? 0), 0);
      return { total, count: dayOuts.length };
    },

    getVariableIncomeHistory(fromISO: string, toISO: string) {
      assertAdmin();
      const fromMs = new Date(fromISO.slice(0, 10) + "T00:00:00.000Z").getTime();
      const toMs = new Date(toISO.slice(0, 10) + "T23:59:59.999Z").getTime();

      const outs = api.movements
        .listMovements()
        .filter((m) => m.status === "OUT" && m.stayType !== "FIJO" && m.checkOutAt);

      const inRange = outs.filter((m) => {
        const t = new Date(m.checkOutAt!).getTime();
        return t >= fromMs && t <= toMs;
      });

      const map: Record<string, number> = {};
      for (const m of inRange) {
        const k = toDateKey(m.checkOutAt!);
        map[k] = (map[k] ?? 0) + (m.amountPaid ?? m.amountCalculated ?? 0);
      }

      const days = Object.keys(map).sort();
      return days.map((d) => ({ date: d, total: map[d] }));
    },

    getExpensesForMonth(year: number, month1to12: number) {
      assertAdmin();
      const { startMs, endMs } = monthBounds(year, month1to12);

      const exps = readExpensesRaw().filter((e) => {
        const t = new Date(e.date).getTime();
        return t >= startMs && t < endMs;
      });

      const total = exps.reduce((acc, e) => acc + (e.amount ?? 0), 0);
      return { total, count: exps.length };
    },

    // “al día de la fecha” (mes calendario actual)
    getMonthSummaryToDate() {
      assertAdmin();

      const now = new Date();
      const year = now.getUTCFullYear();
      const month = now.getUTCMonth() + 1;
      const todayKey = now.toISOString().slice(0, 10);

      const fixed = api.economy.getFixedMonthlySummary(year, month);

      const monthStartKey = new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
      const variableHistory = api.economy.getVariableIncomeHistory(monthStartKey, todayKey);
      const variableMonthToDate = variableHistory.reduce((acc, d) => acc + d.total, 0);
      const variableToday = api.economy.getVariableIncomeForDay(todayKey).total;

      const expenses = api.economy.getExpensesForMonth(year, month);

      // Real (cobrado): variable + fixed.paid
      const realIncome = variableMonthToDate + fixed.paidTotal;

      // Esperado (incluye pendiente fijo del mes): real + fixed.pending
      const expectedIncome = realIncome + fixed.pendingTotal;

      const netReal = realIncome - expenses.total;
      const netExpected = expectedIncome - expenses.total;

      return {
        year,
        month,
        todayKey,

        fixed,
        variable: {
          today: variableToday,
          monthToDate: variableMonthToDate,
          byDay: variableHistory,
        },
        expenses,

        totals: {
          realIncome,
          expectedIncome,
          netReal,
          netExpected,
          pendingFixed: fixed.pendingTotal,
        },
      };
    },
  },
};
