import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getCurrentPrincipal } from "@/modules/identity/server";
import { listPublishedCollection } from "@/modules/content/server/managed-collections";
import { listManagedProducts } from "@/modules/products/server";
import { ReleaseManager } from "@/modules/products/ui/ReleaseManager";
import { getEnv } from "@/server/config/env";
export default async function Page() {
  const user = await getCurrentPrincipal();
  if (!user) return null;
  if (user.role !== "admin") notFound();
  const [projects, products, locale] = await Promise.all([
    listPublishedCollection("projects"),
    listManagedProducts(),
    getLocale(),
  ]);
  return (
    <ReleaseManager
      initial={products}
      origin={new URL(getEnv().SITE_URL).origin}
      projects={projects.map(({ id, titles }) => ({
        value: id,
        label: titles[locale] || titles["zh-CN"] || titles.en || id,
      }))}
    />
  );
}
