import { downloadPackage } from "@/modules/products/server/packages";
import { defineRoute } from "@/server/http/route";
export const GET = defineRoute<{ hash: string; filename: string }>(
  async (_request, { params }) => {
    const { hash, filename } = await params;
    return downloadPackage(hash, filename);
  },
);
