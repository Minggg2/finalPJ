"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Wizard } from "@/components/Wizard";
import { loadSelections, saveSelections } from "@/lib/client-state";
import type { Option, Selections } from "@/lib/types";

export function WizardClient({ options }: { options: Option[] }) {
  const router = useRouter();
  const [initial, setInitial] = useState<Selections | null | undefined>(undefined);
  useEffect(() => setInitial(loadSelections()), []);
  if (initial === undefined) return null;
  return (
    <Wizard
      options={options}
      initial={initial}
      onComplete={(s) => {
        saveSelections(s);
        router.push("/result");
      }}
    />
  );
}
