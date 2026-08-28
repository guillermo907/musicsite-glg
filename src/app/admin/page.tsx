import { HostgatorAdminGate } from "@/components/hostgator/admin-gate";
import { defaultContent } from "@/lib/default-content";

export default function AdminPage() {
  return <HostgatorAdminGate fallbackContent={defaultContent} />;
}
