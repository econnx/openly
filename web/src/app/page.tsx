import Explorer from "@/components/Explorer";
import { getOpportunities } from "@/lib/data";

export default function Home() {
  return <Explorer items={getOpportunities()} />;
}
