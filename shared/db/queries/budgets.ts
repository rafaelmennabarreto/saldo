import { and, eq, gte, lte, sql } from "drizzle-orm";

import { getMonthDateRange } from "../../utils/dateUtils";
import type { Database } from "../client";
import { budgets, categories, transactions } from "../schema";

export function selectBudgetsByMonth(db: Database, referenceMonth: string) {
  return db
    .select({
      id: budgets.id,
      categoryId: budgets.categoryId,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
      plannedCents: budgets.plannedCents,
      referenceMonth: budgets.referenceMonth,
    })
    .from(budgets)
    .innerJoin(categories, eq(budgets.categoryId, categories.id))
    .where(eq(budgets.referenceMonth, referenceMonth))
    .orderBy(categories.name);
}

export function selectBudgetSpentByMonth(db: Database, referenceMonth: string) {
  const { start, end } = getMonthDateRange(referenceMonth);

  return db
    .select({
      categoryId: transactions.categoryId,
      spentCents: sql<number>`coalesce(sum(${transactions.amountCents}), 0)`.mapWith(Number),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.type, "expense"),
        gte(transactions.dueDate, start),
        lte(transactions.dueDate, end),
      ),
    )
    .groupBy(transactions.categoryId);
}

export type BudgetRow = Awaited<ReturnType<typeof selectBudgetsByMonth>>[number];
export type BudgetSpentRow = Awaited<ReturnType<typeof selectBudgetSpentByMonth>>[number];
