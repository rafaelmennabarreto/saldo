import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useColorScheme } from "nativewind";
import { CalendarDays, ChevronDown, ChevronUp, ClipboardList, Wallet } from "lucide-react-native";
import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { Card } from "../../components/Card";
import { DatePicker } from "../../components/Datepicker";
import { FloatingActionButton } from "../../components/FloatingActionButton";
import { FormField } from "../../components/FormField";
import { SelectField } from "../../components/SelectField";
import { SelectModal } from "../../components/SelectModal";
import type { SelectOption } from "../../components/SelectModal";
import { fromCents, toCents } from "../../shared/domain/money";
import { isFinanceColor } from "../../shared/domain/colors";
import type { FinanceColor } from "../../shared/domain/colors";
import { getFinanceIcon } from "../../shared/domain/icons";
import { db } from "../../shared/db/client";
import { upsertBudget } from "../../shared/db/repositories/budgets";
import { useBudgets } from "../../shared/hooks/useBudgets";
import { useCategories } from "../../shared/hooks/useCategories";
import { formatCurrency, parseAmountInput } from "../../shared/utils/currencyUtils";
import { getMonthString, getReferenceMonth } from "../../shared/utils/dateUtils";
import { getColors } from "../../shared/utils/nativeWindUtils";

const toneByColor: Record<FinanceColor, "primary" | "coral300" | "neutral400"> = {
  primary: "primary",
  coral300: "coral300",
  secondary: "primary",
  tertiary: "coral300",
  neutral400: "neutral400",
};

function getColorTone(color: string) {
  return isFinanceColor(color) ? toneByColor[color] : "neutral400";
}

export default function Orcamentos() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [amount, setAmount] = useState("");

  const { colorScheme } = useColorScheme();
  const colors = getColors(colorScheme);

  const referenceMonth = useMemo(() => getReferenceMonth(selectedDate), [selectedDate]);
  const selectedDateText = useMemo(() => {
    const month = getMonthString(selectedDate.getMonth());
    return `${month ?? ""} de ${selectedDate.getFullYear()}`;
  }, [selectedDate]);

  const { budgets } = useBudgets(referenceMonth);
  const { categories } = useCategories();

  const categoryOptions = useMemo<SelectOption[]>(
    () =>
      categories.map((category) => ({
        value: category.id,
        label: category.name,
        icon: getFinanceIcon(category.icon),
        tone: getColorTone(category.color),
      })),
    [categories],
  );

  const selectedCategory = useMemo(
    () => categoryOptions.find((option) => option.value === selectedCategoryId),
    [categoryOptions, selectedCategoryId],
  );

  function onApplyDate(date: Date): void {
    setSelectedDate(date);
    setShowDatePicker(false);
  }

  function openAddModal(): void {
    setAmount("");
    setSelectedCategoryId(categories[0]?.id ?? "");
    setShowAddModal(true);
  }

  function handleSaveBudget(): void {
    const parsedAmount = parseAmountInput(amount);
    const plannedCents = toCents(parsedAmount);

    if (plannedCents < 0) {
      Alert.alert("Valor inválido", "Informe um valor válido para o orçamento.");
      return;
    }

    if (!selectedCategoryId) {
      Alert.alert("Categoria obrigatória", "Selecione uma categoria para o orçamento.");
      return;
    }

    try {
      upsertBudget(db, {
        categoryId: selectedCategoryId,
        referenceMonth,
        plannedCents,
      });
      setShowAddModal(false);
      setAmount("");
      Alert.alert("Orçamento salvo", "O orçamento foi definido para este mês.");
    } catch {
      Alert.alert(
        "Não foi possível salvar",
        "O orçamento não foi gravado. Verifique os dados e tente novamente.",
      );
    }
  }

  return (
    <View className="flex-1 bg-neutral-900">
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="px-4 pb-28 pt-3">
          <View>
            <View className="flex-row items-center gap-2">
              <View className="size-8 items-center justify-center rounded-xl bg-teal-800">
                <ClipboardList size={16} color={colors.primary} />
              </View>
              <AppText className="text-xs font-extrabold tracking-widest">FINANÇAS</AppText>
            </View>

            <AppText className="mt-2 text-xl font-bold">Orçamentos</AppText>
          </View>

          <View className="mt-5 flex-row items-center justify-between gap-3">
            <Card className="rounded-full p-0">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Selecionar período. ${selectedDateText}`}
                className="flex-row items-center gap-2 py-2 pl-3 pr-2 active:opacity-80"
                hitSlop={4}
                onPress={() => setShowDatePicker(true)}
              >
                <CalendarDays size={16} color={colors.primary} />
                <AppText className="text-sm">{selectedDateText}</AppText>
                {showDatePicker ? (
                  <ChevronUp size={16} color={colors.neutral400} />
                ) : (
                  <ChevronDown size={16} color={colors.neutral400} />
                )}
              </Pressable>
            </Card>
          </View>

          <DatePicker
            visible={showDatePicker}
            onApply={onApplyDate}
            onClose={() => setShowDatePicker(false)}
          />

          <View className="mt-6 flex-row items-center justify-between">
            <AppText className="text-base font-bold">Planejamento por categoria</AppText>
            <AppText className="text-xs text-neutral-400">
              {budgets.length} {budgets.length === 1 ? "orçamento" : "orçamentos"}
            </AppText>
          </View>

          <AppText className="mt-1 text-xs text-neutral-400">
            Acompanhe o gasto realizado e o quanto ainda pode ser gasto
          </AppText>

          {budgets.length === 0 ? (
            <Card className="mt-4 rounded-[24px] bg-neutral-850 p-6">
              <AppText className="text-center text-sm text-neutral-400">
                Nenhum orçamento cadastrado para este mês.
              </AppText>
              <AppText className="mt-1 text-center text-xs text-neutral-400">
                Use o botão flutuante para adicionar um novo orçamento.
              </AppText>
            </Card>
          ) : (
            <View className="mt-4 gap-3">
              {budgets.map((budget) => {
                const Icon = getFinanceIcon(budget.categoryIcon);
                const remainingCents = budget.remainingCents;
                const isOverBudget = remainingCents < 0;

                return (
                  <Card key={budget.id} className="rounded-[24px] bg-neutral-850 p-4">
                    <View className="flex-row items-center gap-3">
                      <View className="size-10 items-center justify-center rounded-full bg-neutral-875">
                        <Icon size={18} color={colors.primary} />
                      </View>
                      <View className="flex-1">
                        <AppText className="text-base font-semibold">{budget.categoryName}</AppText>
                        <AppText className="text-xs text-neutral-400">
                          Planejado: {formatCurrency(fromCents(budget.plannedCents))}
                        </AppText>
                      </View>
                    </View>

                    <View className="mt-4 flex-row items-center justify-between">
                      <View>
                        <AppText className="text-xs uppercase tracking-widest text-neutral-400">
                          Gasto realizado
                        </AppText>
                        <AppText className="mt-1 text-lg font-bold">
                          {formatCurrency(fromCents(budget.spentCents))}
                        </AppText>
                      </View>

                      <View className="items-end">
                        <AppText className="text-xs uppercase tracking-widest text-neutral-400">
                          {isOverBudget ? "Ultrapassado" : "Ainda pode gastar"}
                        </AppText>
                        <AppText
                          className={`mt-1 text-lg font-bold ${isOverBudget ? "text-coral-300" : "text-primary"}`}
                        >
                          {isOverBudget
                            ? `- ${formatCurrency(fromCents(Math.abs(remainingCents)))}`
                            : formatCurrency(fromCents(remainingCents))}
                        </AppText>
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <FloatingActionButton accessibilityLabel="Adicionar orçamento" onPress={openAddModal} />

      {showAddModal ? (
        <View className="absolute inset-0 justify-center bg-black/80 px-4">
          <Card className="rounded-[24px] bg-neutral-800 p-0">
            <View className="flex-row items-center justify-between gap-3 border-b border-neutral-850 px-4 py-4">
              <AppText className="text-lg font-bold">Novo orçamento</AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                className="size-9 items-center justify-center rounded-full bg-neutral-850 active:opacity-80"
                hitSlop={4}
                onPress={() => setShowAddModal(false)}
              >
                <Wallet size={16} color={colors.neutral400} />
              </Pressable>
            </View>

            <View className="gap-4 p-4">
              <FormField label="Mês de referência">
                <Card className="flex-row items-center gap-2 rounded-2xl bg-neutral-850 p-3">
                  <CalendarDays size={16} color={colors.primary} />
                  <AppText className="text-sm">{selectedDateText}</AppText>
                </Card>
              </FormField>

              <FormField label="Categoria">
                {selectedCategory ? (
                  <SelectField
                    accessibilityLabel={`Selecionar categoria. Categoria atual ${selectedCategory.label}`}
                    icon={selectedCategory.icon}
                    label={selectedCategory.label}
                    onPress={() => setShowCategoryPicker(true)}
                  />
                ) : (
                  <Card className="rounded-2xl bg-neutral-850 p-4">
                    <AppText className="text-sm text-neutral-400">
                      Nenhuma categoria ativa cadastrada.
                    </AppText>
                  </Card>
                )}
              </FormField>

              <FormField label="Valor planejado">
                <View className="flex-row items-center rounded-2xl bg-neutral-850 px-4 py-3">
                  <AppText className="mr-2 text-lg font-semibold text-neutral-400">R$</AppText>
                  <View className="flex-1 py-1">
                    <AppText className="text-3xl font-extrabold" numberOfLines={1}>
                      {amount || "0,00"}
                    </AppText>
                  </View>
                </View>
                <View className="rounded-2xl bg-neutral-850 px-4 py-2">
                  <View className="flex-row flex-wrap">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Alterar valor"
                      className="px-2 py-1"
                      onPress={() => {
                        // Simple input via Alert prompt is not available in RN by default;
                        // use a basic approach with state manipulation
                      }}
                    >
                      <AppText className="text-xs text-primary">Editar valor</AppText>
                    </Pressable>
                  </View>
                </View>
                <View className="flex-row items-center rounded-2xl bg-neutral-850 px-4 py-2">
                  <AppText className="mr-2 text-lg font-semibold text-neutral-400">R$</AppText>
                  <View className="flex-1">
                    <View className="flex-row">
                      {["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ","].map((key) => (
                        <Pressable
                          key={key}
                          accessibilityRole="button"
                          accessibilityLabel={`Tecla ${key}`}
                          className="flex-1 items-center py-2"
                          onPress={() => {
                            if (key === ",") {
                              if (amount.includes(",")) return;
                              setAmount(amount ? amount + "," : "0,");
                              return;
                            }
                            if (amount.includes(",")) {
                              const parts = amount.split(",");
                              if (parts[1] && parts[1].length >= 2) return;
                            }
                            setAmount(amount + key);
                          }}
                        >
                          <AppText className="text-lg">{key}</AppText>
                        </Pressable>
                      ))}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Apagar"
                        className="flex-1 items-center py-2"
                        onPress={() => {
                          if (!amount) return;
                          setAmount(amount.slice(0, -1));
                        }}
                      >
                        <AppText className="text-lg">⌫</AppText>
                      </Pressable>
                    </View>
                  </View>
                </View>
              </FormField>

              <AppButton text="Salvar orçamento" onPress={handleSaveBudget} />
            </View>
          </Card>
        </View>
      ) : null}

      <SelectModal
        visible={showCategoryPicker}
        title="Selecionar categoria"
        options={categoryOptions}
        selectedValue={selectedCategory?.value}
        onSelect={(option) => {
          setSelectedCategoryId(option.value);
          setShowCategoryPicker(false);
        }}
        onClose={() => setShowCategoryPicker(false)}
      />
    </View>
  );
}
