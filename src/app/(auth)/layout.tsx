import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <div className="w-full max-w-sm py-10">
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <Logo className="size-10" />
          <span className="text-2xl font-semibold tracking-tight">Resell</span>
        </div>
        {children}
      </div>
    </main>
  );
}
