import "server-only";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getDict, type Dict } from "./index";
import type { Language } from "@/lib/types";

/** Language for chrome rendered outside the app shell (mirrors the saved preference; Serbian by default). */
export async function cookieLanguage(): Promise<Language> {
  return (await cookies()).get("resell-lang")?.value === "en" ? "en" : "sr";
}

/** Localized <title> for a page: `export const generateMetadata = () => pageTitle((t) => t.nav.inventory);` */
export async function pageTitle(pick: (t: Dict) => string): Promise<Metadata> {
  return { title: pick(getDict(await cookieLanguage())) };
}
