import { Delete, Equal, X } from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useMemo, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { twMerge } from "tailwind-merge";
import { fromCents, isPositiveCents, toCents } from "../shared/domain/money";
import { formatAmountInput, parseAmountInput } from "../shared/utils/currencyUtils";
import { getColors } from "../shared/utils/nativeWindUtils";
import { AppButton } from "./AppButton";
import { AppText } from "./AppText";
import { Card } from "./Card";

type Operator = "+" | "-" | "×" | "÷";

type CalculatorModalProps = {
  visible: boolean;
  initialValue?: string;
  onApply(value: number): void;
  onClose(): void;
};

type CalculatorContentProps = {
  initialValue?: string;
  onApply(value: number): void;
  onClose(): void;
};

type KeyButtonProps = {
  label: string;
  accessibilityLabel: string;
  onPress(): void;
  tone?: "default" | "operator" | "action";
  className?: string;
};

function calculate(leftCents: number, rightCents: number, operator: Operator): number {
  switch (operator) {
    case "+":
      return leftCents + rightCents;
    case "-":
      return leftCents - rightCents;
    case "×":
      return Math.round((leftCents * rightCents) / 100);
    case "÷":
      return rightCents === 0 ? Number.NaN : Math.round((leftCents / rightCents) * 100);
  }
}

function formatDisplay(value: string): string {
  if (!value || value === "-") return value || "0";
  const [integerPart, decimalPart] = value.split(",");
  const safeInteger = integerPart === "" || integerPart === "-" ? `${integerPart}0` : integerPart;
  const numericInteger = Number(safeInteger.replace(/\./g, ""));
  if (!Number.isFinite(numericInteger)) return "0";
  const formattedInteger = safeInteger.startsWith("-")
    ? `-${Math.abs(numericInteger).toLocaleString("pt-BR")}`
    : Math.abs(numericInteger).toLocaleString("pt-BR");

  if (decimalPart === undefined) return formattedInteger;
  return `${formattedInteger},${decimalPart}`;
}

function toDisplayFromCents(cents: number): string {
  if (!Number.isFinite(cents)) return "0";
  return formatAmountInput(fromCents(cents)).replace(/,00$/, "");
}

function getInitialDisplay(initialValue?: string): string {
  const cents = toCents(parseAmountInput(initialValue ?? ""));
  return isPositiveCents(cents) ? toDisplayFromCents(cents) : "0";
}

function KeyButton({
  label,
  accessibilityLabel,
  onPress,
  tone = "default",
  className,
}: KeyButtonProps) {
  const toneClassName = {
    default: "bg-neutral-850",
    operator: "bg-teal-800",
    action: "bg-neutral-800",
  } as const;

  const textClassName = {
    default: "text-white",
    operator: "text-primary",
    action: "text-neutral-400",
  } as const;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={twMerge(
        "h-14 flex-1 items-center justify-center rounded-2xl active:opacity-80",
        toneClassName[tone],
        className,
      )}
      onPress={onPress}
    >
      <AppText className={twMerge("text-xl font-semibold", textClassName[tone])}>{label}</AppText>
    </Pressable>
  );
}

function CalculatorContent({ initialValue, onApply, onClose }: CalculatorContentProps) {
  const { colorScheme } = useColorScheme();
  const colors = getColors(colorScheme);

  const [displayValue, setDisplayValue] = useState(() => getInitialDisplay(initialValue));
  const [previousValue, setPreviousValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<Operator | null>(null);
  const [shouldReplaceDisplay, setShouldReplaceDisplay] = useState(false);
  const [expression, setExpression] = useState("");

  const formattedDisplay = useMemo(() => formatDisplay(displayValue), [displayValue]);

  function getCurrentCents(): number {
    return toCents(parseAmountInput(displayValue));
  }

  function inputDigit(digit: string): void {
    if (shouldReplaceDisplay) {
      setShouldReplaceDisplay(false);
      setDisplayValue(digit);
      return;
    }

    setDisplayValue((current) => {
      if (current === "0") return digit;
      const [, decimalPart] = current.split(",");
      if (decimalPart !== undefined && decimalPart.length >= 2) return current;
      if (current.replace(/\D/g, "").length >= 12) return current;
      return `${current}${digit}`;
    });
  }

  function inputDecimal(): void {
    if (shouldReplaceDisplay) {
      setShouldReplaceDisplay(false);
      setDisplayValue("0,");
      return;
    }

    setDisplayValue((current) => (current.includes(",") ? current : `${current},`));
  }

  function clearAll(): void {
    setDisplayValue("0");
    setPreviousValue(null);
    setOperator(null);
    setShouldReplaceDisplay(false);
    setExpression("");
  }

  function backspace(): void {
    if (shouldReplaceDisplay) return;
    setDisplayValue((current) => {
      if (current.length <= 1) return "0";
      const next = current.slice(0, -1);
      return next === "-" || next === "" ? "0" : next;
    });
  }

  function handleOperator(nextOperator: Operator): void {
    const currentCents = getCurrentCents();

    if (previousValue !== null && operator && !shouldReplaceDisplay) {
      const resultCents = calculate(previousValue, currentCents, operator);
      if (!Number.isFinite(resultCents)) {
        setDisplayValue("0");
        setPreviousValue(null);
        setOperator(null);
        setExpression("Não é possível dividir por zero");
        setShouldReplaceDisplay(true);
        return;
      }
      const display = toDisplayFromCents(resultCents);
      setPreviousValue(resultCents);
      setDisplayValue(display);
      setExpression(`${formatDisplay(display)} ${nextOperator}`);
    } else {
      setPreviousValue(currentCents);
      setExpression(`${formatDisplay(displayValue)} ${nextOperator}`);
    }

    setOperator(nextOperator);
    setShouldReplaceDisplay(true);
  }

  function evaluate(): void {
    if (previousValue === null || !operator) return;

    const resultCents = calculate(previousValue, getCurrentCents(), operator);
    if (!Number.isFinite(resultCents)) {
      setDisplayValue("0");
      setPreviousValue(null);
      setOperator(null);
      setExpression("Não é possível dividir por zero");
      setShouldReplaceDisplay(true);
      return;
    }

    const leftDisplay = toDisplayFromCents(previousValue);
    setExpression(`${formatDisplay(leftDisplay)} ${operator} ${formatDisplay(displayValue)} =`);
    setDisplayValue(toDisplayFromCents(resultCents));
    setPreviousValue(null);
    setOperator(null);
    setShouldReplaceDisplay(true);
  }

  function applyValue(): void {
    let resultCents = getCurrentCents();

    if (previousValue !== null && operator && !shouldReplaceDisplay) {
      const pending = calculate(previousValue, resultCents, operator);
      if (!Number.isFinite(pending)) {
        setExpression("Não é possível dividir por zero");
        setShouldReplaceDisplay(true);
        return;
      }
      resultCents = pending;
    }

    if (!isPositiveCents(resultCents)) {
      setExpression("Informe um valor maior que zero");
      setShouldReplaceDisplay(true);
      return;
    }

    onApply(fromCents(resultCents));
  }

  return (
    <SafeAreaView className="flex-1 justify-end bg-black/80" edges={["bottom"]}>
      <Card className="rounded-t-[24px] bg-neutral-800 px-4 pb-4 pt-5">
        <View className="flex-row items-center justify-between gap-3">
          <View>
            <AppText className="text-lg font-bold">Calculadora</AppText>
            <AppText className="text-xs text-neutral-400">
              Calcule e aplique o valor no lançamento
            </AppText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fechar calculadora"
            className="size-9 items-center justify-center rounded-full bg-neutral-850 active:opacity-80"
            hitSlop={4}
            onPress={onClose}
          >
            <X size={16} color={colors.neutral400} />
          </Pressable>
        </View>

        <View className="mt-4 rounded-2xl bg-neutral-850 px-4 py-4">
          <AppText className="min-h-[20px] text-right text-xs text-neutral-400" numberOfLines={2}>
            {expression || " "}
          </AppText>
          <View className="mt-1 flex-row items-end justify-end gap-2">
            <AppText className="mb-1 text-base font-semibold text-neutral-400">R$</AppText>
            <AppText className="text-right text-4xl font-extrabold text-white" numberOfLines={1}>
              {formattedDisplay}
            </AppText>
          </View>
        </View>

        <View className="mt-4 gap-2">
          <View className="flex-row gap-2">
            <KeyButton
              label="C"
              accessibilityLabel="Limpar cálculo"
              onPress={clearAll}
              tone="action"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Apagar último dígito"
              className="h-14 flex-1 items-center justify-center rounded-2xl bg-neutral-850 active:opacity-80"
              onPress={backspace}
            >
              <Delete size={20} color={colors.neutral400} />
            </Pressable>
            <KeyButton
              label="÷"
              accessibilityLabel="Dividir"
              onPress={() => handleOperator("÷")}
              tone="operator"
            />
            <KeyButton
              label="×"
              accessibilityLabel="Multiplicar"
              onPress={() => handleOperator("×")}
              tone="operator"
            />
          </View>

          <View className="flex-row gap-2">
            <KeyButton label="7" accessibilityLabel="Número 7" onPress={() => inputDigit("7")} />
            <KeyButton label="8" accessibilityLabel="Número 8" onPress={() => inputDigit("8")} />
            <KeyButton label="9" accessibilityLabel="Número 9" onPress={() => inputDigit("9")} />
            <KeyButton
              label="-"
              accessibilityLabel="Subtrair"
              onPress={() => handleOperator("-")}
              tone="operator"
            />
          </View>

          <View className="flex-row gap-2">
            <KeyButton label="4" accessibilityLabel="Número 4" onPress={() => inputDigit("4")} />
            <KeyButton label="5" accessibilityLabel="Número 5" onPress={() => inputDigit("5")} />
            <KeyButton label="6" accessibilityLabel="Número 6" onPress={() => inputDigit("6")} />
            <KeyButton
              label="+"
              accessibilityLabel="Somar"
              onPress={() => handleOperator("+")}
              tone="operator"
            />
          </View>

          <View className="flex-row gap-2">
            <KeyButton label="1" accessibilityLabel="Número 1" onPress={() => inputDigit("1")} />
            <KeyButton label="2" accessibilityLabel="Número 2" onPress={() => inputDigit("2")} />
            <KeyButton label="3" accessibilityLabel="Número 3" onPress={() => inputDigit("3")} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Calcular resultado"
              className="h-14 flex-1 items-center justify-center rounded-2xl bg-teal-800 active:opacity-80"
              onPress={evaluate}
            >
              <Equal size={22} color={colors.primary} />
            </Pressable>
          </View>

          <View className="flex-row gap-2">
            <KeyButton
              label="0"
              accessibilityLabel="Número 0"
              onPress={() => inputDigit("0")}
              className="flex-[2]"
            />
            <KeyButton label="," accessibilityLabel="Vírgula decimal" onPress={inputDecimal} />
            <View className="flex-1" />
          </View>
        </View>

        <View className="mt-4 flex-row gap-3">
          <AppButton className="flex-1" text="Cancelar" variant="secondary" onPress={onClose} />
          <AppButton className="flex-1" text="Usar valor" onPress={applyValue} />
        </View>
      </Card>
    </SafeAreaView>
  );
}

export function CalculatorModal({ visible, initialValue, onApply, onClose }: CalculatorModalProps) {
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <CalculatorContent
        key={`${visible}-${initialValue ?? "0"}`}
        initialValue={initialValue}
        onApply={onApply}
        onClose={onClose}
      />
    </Modal>
  );
}
