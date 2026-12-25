// Edit this list to change the preset footwear sizes.
export const SIZE_OPTIONS = [1,2,3,4,5,6,7,8,9,10,11,12];

// Preserve previously saved numeric sizes even if presets change later.
export function normalizeSizes(value) {
  return Array.isArray(value) ? [...new Set(value.filter(s=>typeof s === "number" && Number.isFinite(s) && s>0))].sort((a,b)=>a-b) : [];
}
