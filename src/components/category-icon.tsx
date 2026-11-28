import {
  Baby, Bike, Book, Camera, Car, Cpu, Drone, Dumbbell, Footprints, Gamepad2, Gem, Guitar, Headphones, Keyboard, Lamp, Laptop, Monitor,
  Mouse, Package, Printer, Refrigerator, Shirt, Smartphone, Sofa, Speaker, Tablet, Tv, WashingMachine, Watch, Wrench, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  package: Package,
  smartphone: Smartphone,
  laptop: Laptop,
  monitor: Monitor,
  tablet: Tablet,
  mouse: Mouse,
  keyboard: Keyboard,
  cpu: Cpu,
  printer: Printer,
  gamepad: Gamepad2,
  headphones: Headphones,
  speaker: Speaker,
  camera: Camera,
  drone: Drone,
  tv: Tv,
  watch: Watch,
  appliance: Refrigerator,
  washer: WashingMachine,
  lamp: Lamp,
  sofa: Sofa,
  shirt: Shirt,
  shoes: Footprints,
  jewelry: Gem,
  guitar: Guitar,
  book: Book,
  baby: Baby,
  fitness: Dumbbell,
  bike: Bike,
  car: Car,
  tools: Wrench,
};

export const CATEGORY_COLORS = ["#2563eb", "#4f46e5", "#7c3aed", "#db2777", "#be123c", "#ea580c", "#a16207", "#65a30d", "#0d9488", "#0891b2", "#64748b", "#171717"];

export function CategoryIcon({ icon, color, className, size = "md" }: { icon: string; color: string; className?: string; size?: "sm" | "md" | "lg" }) {
  const Icon = CATEGORY_ICONS[icon] ?? Package;
  const box = size === "sm" ? "size-6 rounded-md" : size === "lg" ? "size-11 rounded-xl" : "size-8 rounded-lg";
  const ico = size === "sm" ? "size-3.5" : size === "lg" ? "size-5" : "size-4";
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center", box, className)} style={{ backgroundColor: `${color}1f`, color }} aria-hidden>
      <Icon className={ico} />
    </span>
  );
}
