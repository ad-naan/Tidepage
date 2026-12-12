import { upsertProduct } from "@/modules/products/server";
import { requirePrincipal } from "@/modules/identity/server";
import { boundedJson } from "@/server/http/body";
import { requireSameOrigin } from "@/server/http/origin";
import { defineRoute, jsonData } from "@/server/http/route";

export const POST = defineRoute(async (request, { requestId }) => {
  requireSameOrigin(request);
  await requirePrincipal(["admin"]);
  return jsonData(
    await upsertProduct(await boundedJson(request, 16 * 1024)),
    requestId,
    { status: 201 },
  );
});
