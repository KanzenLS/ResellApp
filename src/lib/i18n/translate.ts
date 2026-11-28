import type { Dict } from "./en";
import { fmt } from "./index";

/** Resolve an i18n key like "validation.required"; unknown keys are returned as-is (plain messages). */
export function tr(dict: Dict, key: string | undefined | null, values?: Record<string, string | number>): string {
  if (!key) return "";
  let cur: unknown = dict;
  for (const part of key.split(".")) {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) cur = (cur as Record<string, unknown>)[part];
    else return values ? fmt(key, values) : key;
  }
  return typeof cur === "string" ? (values ? fmt(cur, values) : cur) : key;
}
