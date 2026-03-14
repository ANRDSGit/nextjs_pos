import DashboardShell from "./DashboardShell";
import { auth } from "@/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const user = session?.user;

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
