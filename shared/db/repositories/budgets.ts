import { randomUUID } from "expo-crypto";
import { and, eq } from "drizzle-orm";

import type { Database } from "../client";
import { budgets } from "../schema";

export type CreateBudgetInput = {
  categoryId: string;
  referenceMonth: string;
  plannedCents: number;
};

export function createBudget(db: Database, input: CreateBudgetInput): string {
  if (!Number.isInteger(input.plannedCents) || input.plannedCents < 0) {
    throw new Error("Budget planned amount must be a non-negative integer in cents.");
  }

  const id = randomUUID();

  db.insert(budgets)
    .values({
      id,
      categoryId: input.categoryId,
      referenceMonth: input.referenceMonth,
      plannedCents: input.plannedCents,
    })
    .run();

  return id;
}

export function updateBudget(db: Database, id: string, plannedCents: number): void {
  if (!Number.isInteger(plannedCents) || plannedCents < 0) {
    throw new Error("Budget planned amount must be a non-negative integer in cents.");
  }

  const now = new Date().toISOString();

  db.update(budgets).set({ plannedCents, updatedAt: now }).where(eq(budgets.id, id)).run();
}

export function deleteBudget(db: Database, id: string): void {
  db.delete(budgets).where(eq(budgets.id, id)).run();
}

export function upsertBudget(db: Database, input: CreateBudgetInput): string {
  if (!Number.isInteger(input.plannedCents) || input.plannedCents < 0) {
    throw new Error("Budget planned amount must be a non-negative integer in cents.");
  }

  const existing = db
    .select()
    .from(budgets)
    .where(
      and(
        eq(budgets.categoryId, input.categoryId),
        eq(budgets.referenceMonth, input.referenceMonth),
      ),
    )
    .get();

  if (existing) {
    const now = new Date().toISOString();
    db.update(budgets)
      .set({ plannedCents: input.plannedCents, updatedAt: now })
      .where(eq(budgets.id, existing.id))
      .run();
    return existing.id;
  }

  return createBudget(db, input);
}
