import { Header } from "@/components/Header";
import { EnsureUser } from "@/components/EnsureUser";
import { MobileNav } from "@/components/MobileNav";

export const dynamic = "force-dynamic";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <EnsureUser />
      <Header variant="app" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      <MobileNav />
    </div>
  );
}
