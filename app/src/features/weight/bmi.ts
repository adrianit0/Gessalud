/**
 * BMI = weight / (height in meters)², rounded to one decimal.
 * Returns null without a usable height (the UI then links to the profile).
 */
export function calculateBmi(weightKg: number, heightCm: number | null): number | null {
  if (heightCm === null || heightCm <= 0 || !Number.isFinite(heightCm)) {
    return null;
  }
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

/**
 * WHO reference range for a BMI value, as informative data only — never
 * clinical interpretation or advice (constitution §4).
 */
export function bmiWhoRange(bmi: number): string {
  if (bmi < 18.5) {
    return "rango OMS: bajo peso";
  }
  if (bmi < 25) {
    return "rango OMS: peso normal";
  }
  if (bmi < 30) {
    return "rango OMS: sobrepeso";
  }
  return "rango OMS: obesidad";
}
