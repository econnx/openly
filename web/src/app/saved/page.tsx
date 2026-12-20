import Saved from "@/components/Saved";
import { getOpportunities } from "@/lib/data";

export default function Page() {
  return <Saved items={getOpportunities()} />;
}
