import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useMemo } from "react";

import { db } from "../db/client";
import { selectBudgetSpentByMonth, selectBudgetsByMonth } from "../db/queries/budgets";

export type BudgetListItem = {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  plannedCents: number;
  spentCents: number;
  remainingCents: number;
};

export function useBudgets(referenceMonth: string) {
  const budgetsQuery = useMemo(() => selectBudgetsByMonth(db, referenceMonth), [referenceMonth]);
  const spentQuery = useMemo(() => selectBudgetSpentByMonth(db, referenceMonth), [referenceMonth]);

  const budgets = useLiveQuery(budgetsQuery, [referenceMonth]);
  const spent = useLiveQuery(spentQuery, [referenceMonth]);

  const items = useMemo<BudgetListItem[]>(() => {
    const spentMap = new Map<string, number>();

    (spent.data ?? []).forEach((row) => {
      spentMap.set(row.categoryId, row.spentCents);
    });

    return (budgets.data ?? []).map((budget) => {
      const spentCents = spentMap.get(budget.categoryId) ?? 0;
      const remainingCents = budget.plannedCents - spentCents;

      return {
        id: budget.id,
        categoryId: budget.categoryId,
        categoryName: budget.categoryName,
        categoryIcon: budget.categoryIcon,
        categoryColor: budget.categoryColor,
        plannedCents: budget.plannedCents,
        spentCents,
        remainingCents,
      };
    });
  }, [budgets.data, spent.data]);

  return {
    budgets: items,
    error: budgets.error ?? spent.error,
  };
}
