import { getLocale } from "next-intl/server";
import { ProjectsView } from "@/modules/content/ui/projects/ProjectsView";
import { getProjects } from "@/modules/content/server";
import { getReadingImageDimensions } from "@/modules/content/server/reading-image-dimensions";
import { getPageMetadata } from "@/server/seo/metadata";
import { listProductsForProjects } from "@/modules/products/server";
export const generateMetadata = () => getPageMetadata("/projects");
export default async function Page({
  searchParams,
}: PageProps<"/[locale]/projects">) {
  const locale = await getLocale();
  const { open } = await searchParams;
  const projects = await getProjects(locale);
  const [imageDimensions, products] = await Promise.all([
    getReadingImageDimensions(projects.map((project) => project.body)),
    listProductsForProjects(projects),
  ]);
  const initialId = typeof open === "string" ? open : undefined;
  return (
    <ProjectsView
      key={initialId}
      projects={projects}
      imageDimensions={imageDimensions}
      products={products}
      initialId={initialId}
    />
  );
}
