"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { fieldErrors } from "@/features/auth/schemas";
import type { Food } from "@/features/foods/api";
import {
  autoKcalText,
  estimatedKcal,
  formatAmount,
  kcalMismatch,
  toReference,
  toServing,
  unitShortLabels,
  type ValueBasis,
} from "@/features/foods/nutrition";
import {
  caloriesUnitLabels,
  foodSchema,
  parseDecimal,
  unitOptionLabels,
  unitValues,
  type FoodInput,
  type Unit,
} from "@/features/foods/schemas";

const nutrientFields = [
  { key: "fat", label: "Grasa" },
  { key: "satFat", label: "Grasa saturada" },
  { key: "carbs", label: "Carbohidratos" },
  { key: "sugar", label: "Azúcar" },
  { key: "fiber", label: "Fibra" },
  { key: "protein", label: "Proteína" },
  { key: "salt", label: "Sal" },
] as const;

type NutrientKey = (typeof nutrientFields)[number]["key"];

export interface FoodFormValues {
  name: string;
  brand: string;
  unit: Unit;
  servingSize: string;
  /** Whether the values below are typed per reference (100 g/ml, 1 ud) or per serving. */
  basis: ValueBasis;
  caloriesReference: string;
  caloriesPending: boolean;
  fat: string;
  satFat: string;
  carbs: string;
  sugar: string;
  fiber: string;
  protein: string;
  salt: string;
  isFavorite: boolean;
  /** EAN/UPC code of a packaged product (It-16), or "". */
  barcode: string;
}

export function emptyFoodValues(): FoodFormValues {
  return {
    name: "",
    brand: "",
    unit: "gr",
    servingSize: "",
    basis: "reference",
    caloriesReference: "",
    caloriesPending: false,
    fat: "",
    satFat: "",
    carbs: "",
    sugar: "",
    fiber: "",
    protein: "",
    salt: "",
    isFavorite: false,
    barcode: "",
  };
}

function toText(value: number | null): string {
  return value === null ? "" : String(value).replace(".", ",");
}

/** Form values of a saved food (typed per its reference). */
export function valuesFromFood(food: Food): FoodFormValues {
  return {
    name: food.name,
    brand: food.brand ?? "",
    unit: food.unit,
    servingSize: toText(food.servingSize),
    basis: "reference",
    caloriesReference: toText(food.caloriesReference),
    caloriesPending: food.caloriesPending,
    fat: toText(food.fat),
    satFat: toText(food.satFat),
    carbs: toText(food.carbs),
    sugar: toText(food.sugar),
    fiber: toText(food.fiber),
    protein: toText(food.protein),
    salt: toText(food.salt),
    isFavorite: food.isFavorite,
    barcode: food.barcode ?? "",
  };
}

/** A typed number or null (empty / not a valid number yet). */
function liveNumber(text: string): number | null {
  const value = parseDecimal(text);
  return value !== null && Number.isFinite(value) && value >= 0 ? value : null;
}

function referenceLabel(unit: Unit): string {
  return unit === "ud" ? "Por unidad" : `Por 100 ${unitShortLabels[unit]}`;
}

interface FoodFormProps {
  initial?: FoodFormValues;
  /** When editing, the measurement unit is locked (recipes depend on it). */
  lockUnit?: boolean;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (input: FoodInput) => Promise<void>;
  onCancel?: () => void;
}

/**
 * "Mis alimentos" form (It-9): name, brand, unit, serving size and kcal plus 7
 * nutrients, typed per 100 g/ml (or per unit) or per serving; values are saved
 * per the food's reference. Warns, without blocking, when the kcal do not
 * match the macros (±15 %).
 */
export function FoodForm({
  initial,
  lockUnit = false,
  submitLabel,
  submittingLabel,
  onSubmit,
  onCancel,
}: FoodFormProps) {
  const [values, setValues] = useState<FoodFormValues>(initial ?? emptyFoodValues());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function set<K extends keyof FoodFormValues>(key: K, value: FoodFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  /**
   * Nutrient inputs. Editing fat, carbohydrates or protein recalculates the
   * kcal (4/4/9 kcal per gram of pure macronutrient, in the same basis as the
   * values typed); saturated fat and sugar are already part of fat and
   * carbohydrates, so they never add kcal. The kcal stay editable by hand.
   */
  function setNutrient(key: NutrientKey, value: string) {
    setValues((current) => {
      const next = { ...current, [key]: value };
      if ((key === "fat" || key === "carbs" || key === "protein") && !current.caloriesPending) {
        const auto = autoKcalText(next.fat, next.carbs, next.protein);
        if (auto !== null) {
          next.caloriesReference = auto;
        }
      }
      return next;
    });
  }

  const short = unitShortLabels[values.unit];
  const servingSize = liveNumber(values.servingSize);
  const hasServing = servingSize !== null && servingSize > 0;
  const basis: ValueBasis = values.basis === "serving" && hasServing ? "serving" : "reference";
  const kcalLabel = basis === "serving" ? "kcal por ración" : caloriesUnitLabels[values.unit];

  // Live values in the typed basis, and their conversion to the other one.
  const typedKcal = values.caloriesPending ? null : liveNumber(values.caloriesReference);
  const typedFat = liveNumber(values.fat);
  const typedCarbs = liveNumber(values.carbs);
  const typedProtein = liveNumber(values.protein);
  const showMismatch = kcalMismatch(typedKcal, typedFat, typedCarbs, typedProtein);

  function converted(value: number | null): number | null {
    if (value === null || !hasServing) {
      return null;
    }
    const reference = toReference(value, basis, values.unit, servingSize);
    return basis === "serving" ? reference : toServing(reference, values.unit, servingSize);
  }

  const other = {
    kcal: converted(typedKcal),
    fat: converted(typedFat),
    carbs: converted(typedCarbs),
    protein: converted(typedProtein),
  };
  const showOther = hasServing && Object.values(other).some((value) => value !== null);
  const gramsText = (value: number | null) => (value === null ? "—" : formatAmount(value));

  const otherBasisLabel =
    basis === "serving"
      ? `${referenceLabel(values.unit)}:`
      : `Por ración (${formatAmount(servingSize ?? 0)} ${short}):`;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    // "Se pondrá más tarde" wins: clear the calories and mark them pending.
    const candidate = values.caloriesPending ? { ...values, caloriesReference: "" } : values;
    const parsed = foodSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    if (values.basis === "serving" && parsed.data.servingSize === null) {
      setErrors({ servingSize: "Indica el tamaño de la ración para usar valores por ración" });
      return;
    }
    setErrors({});

    const data = parsed.data;
    const convert = (value: number | null) =>
      toReference(value, values.basis, data.unit, data.servingSize);
    const input: FoodInput = {
      ...data,
      caloriesReference: convert(data.caloriesReference),
      fat: convert(data.fat),
      satFat: convert(data.satFat),
      carbs: convert(data.carbs),
      sugar: convert(data.sugar),
      fiber: convert(data.fiber),
      protein: convert(data.protein),
      salt: convert(data.salt),
    };

    setIsSubmitting(true);
    try {
      await onSubmit(input);
    } catch (error) {
      setFormError(
        // Saved on the device (It-10): the only expected failures are a repeated
        // name or barcode.
        error instanceof Error &&
          (error.name === "DuplicateNameError" || error.name === "DuplicateBarcodeError")
          ? error.message
          : "No se pudo guardar el alimento.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const segmentClass = (active: boolean) =>
    `min-h-11 flex-1 rounded-lg px-3 text-sm font-medium ${
      active ? "bg-primary text-white" : "text-muted"
    } disabled:opacity-50`;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField
        id="foodName"
        label="Nombre del alimento"
        value={values.name}
        onChange={(value) => set("name", value)}
        error={errors.name}
      />

      <FormField
        id="foodBrand"
        label="Marca (opcional)"
        value={values.brand}
        onChange={(value) => set("brand", value)}
        error={errors.brand}
        autoComplete="off"
      />

      <FormField
        id="foodBarcode"
        label="Código de barras (opcional)"
        inputMode="numeric"
        value={values.barcode}
        onChange={(value) => set("barcode", value)}
        error={errors.barcode}
        autoComplete="off"
      />

      <div className="flex flex-col gap-1">
        <label htmlFor="foodUnit" className="text-sm font-medium">
          Tipo de medición
        </label>
        <select
          id="foodUnit"
          value={values.unit}
          disabled={lockUnit}
          onChange={(event) => set("unit", event.target.value as Unit)}
          aria-invalid={Boolean(errors.unit)}
          className="min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-base text-foreground outline-none focus:border-accent disabled:opacity-60 aria-[invalid=true]:border-danger"
        >
          {unitValues.map((unit) => (
            <option key={unit} value={unit}>
              {unitOptionLabels[unit]}
            </option>
          ))}
        </select>
        {lockUnit ? (
          <p className="text-xs text-muted">
            El tipo de medición no se puede cambiar tras crear el alimento.
          </p>
        ) : null}
        {errors.unit ? <p className="text-sm text-danger">{errors.unit}</p> : null}
      </div>

      <FormField
        id="foodServing"
        label={`Tamaño de la ración (${short}, opcional)`}
        inputMode="decimal"
        value={values.servingSize}
        onChange={(value) => set("servingSize", value)}
        error={errors.servingSize}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Valores nutricionales</legend>
        <div className="flex gap-1 rounded-lg border border-border bg-surface-raised p-1">
          <button
            type="button"
            aria-pressed={basis === "reference"}
            onClick={() => set("basis", "reference")}
            className={segmentClass(basis === "reference")}
          >
            {referenceLabel(values.unit)}
          </button>
          <button
            type="button"
            aria-pressed={basis === "serving"}
            disabled={!hasServing}
            onClick={() => set("basis", "serving")}
            className={segmentClass(basis === "serving")}
          >
            Por ración
          </button>
        </div>
        {!hasServing ? (
          <p className="text-xs text-muted">
            Indica el tamaño de la ración para poder introducir los valores por ración.
          </p>
        ) : null}
      </fieldset>

      {!values.caloriesPending ? (
        <FormField
          id="foodCalories"
          label={kcalLabel}
          inputMode="decimal"
          value={values.caloriesReference}
          onChange={(value) => set("caloriesReference", value)}
          error={errors.caloriesReference}
        />
      ) : null}

      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={values.caloriesPending}
          onChange={(event) => set("caloriesPending", event.target.checked)}
          className="size-5 accent-primary"
        />
        Se pondrá más tarde
      </label>

      <p className="-mb-2 text-xs text-muted">
        Gramos de cada macronutriente, no el peso del alimento. Al cambiar grasa, carbohidratos o
        proteína, las kcal se calculan solas (4 kcal/g carbohidratos y proteína, 9 kcal/g grasa);
        luego puedes ajustarlas.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {nutrientFields.map(({ key, label }) => (
          <FormField
            key={key}
            id={`food-${key}`}
            label={`${label} (g)`}
            inputMode="decimal"
            value={values[key as NutrientKey]}
            onChange={(value) => setNutrient(key as NutrientKey, value)}
            error={errors[key]}
          />
        ))}
      </div>

      {showMismatch ? (
        <p role="status" className="flex gap-2 rounded-lg bg-warning/10 p-3 text-sm text-warning">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          Las kcal no cuadran con los macros (4 × carbohidratos + 4 × proteína + 9 × grasa ={" "}
          {formatAmount(Math.round(estimatedKcal(typedFat, typedCarbs, typedProtein)))} kcal).
          Revísalo; puedes guardar igualmente.
        </p>
      ) : null}

      {showOther ? (
        <p className="rounded-lg bg-surface-raised p-3 text-xs text-muted">
          <span className="font-medium text-foreground">{otherBasisLabel}</span>{" "}
          {other.kcal === null ? "—" : formatAmount(Math.round(other.kcal))} kcal · G{" "}
          {gramsText(other.fat)} g · C {gramsText(other.carbs)} g · P {gramsText(other.protein)} g
        </p>
      ) : null}

      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={values.isFavorite}
          onChange={(event) => set("isFavorite", event.target.checked)}
          className="size-5 accent-primary"
        />
        Marcar como favorito
      </label>

      {formError ? (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {formError}
        </p>
      ) : null}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-11 flex-1 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted disabled:opacity-50"
          >
            Cancelar
          </button>
        ) : null}
      </div>
    </form>
  );
}
