import type { Category } from "../domain/types";

export const CATEGORY_LABEL: Record<Category, string> = {
  "game-topup": "Game top-up",
  "digital-voucher": "Voucher digital",
  "design-template": "Template desain",
};

export const CATEGORY_OPTIONS = (Object.keys(CATEGORY_LABEL) as Category[]).map(
  (value) => ({
    value,
    label: CATEGORY_LABEL[value],
  }),
);
