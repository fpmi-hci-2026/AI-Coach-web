import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "Каталог упражнений",
};

export default function CatalogPage() {
  return (
    <ProtectedShell>
      <CatalogView />
    </ProtectedShell>
  );
}
