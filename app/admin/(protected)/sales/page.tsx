import { getOptions } from "@/lib/master";
import { SalesClient } from "./SalesClient";

// A-06 영업 모드
export default async function SalesPage() {
  return <SalesClient options={await getOptions()} />;
}
