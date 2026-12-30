import { AdminOnly } from "@/components/AdminOnly";

export default function VisitesLayout({ children }: { children: React.ReactNode }) {
  return <AdminOnly>{children}</AdminOnly>;
}
