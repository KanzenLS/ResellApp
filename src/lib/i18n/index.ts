import { en, type Dict } from "./en";
import { sr } from "./sr";
import type { Language } from "@/lib/types";

export type { Dict };
export const dictionaries: Record<Language, Dict> = { en, sr };

export function getDict(lang: Language): Dict {
  return dictionaries[lang] ?? sr;
}

/** Replace {key} placeholders. */
export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`));
}
