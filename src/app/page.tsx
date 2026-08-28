import { RuntimeSitePage } from "@/components/hostgator/runtime-site-page";
import { defaultContent } from "@/lib/default-content";

export default function Page() {
  return <RuntimeSitePage initialContent={defaultContent} page="home" />;
}
