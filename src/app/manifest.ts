import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Resell — upravljanje preprodajom",
    short_name: "Resell",
    description: "Pratite inventar, investicije, prodaju i profit od preprodaje.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    lang: "sr-Latn",
    orientation: "portrait",
    background_color: "#f9fafb",
    theme_color: "#1f2125",
    categories: ["finance", "business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Dodaj proizvod", short_name: "Dodaj", url: "/add", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Inventar", url: "/inventory", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
