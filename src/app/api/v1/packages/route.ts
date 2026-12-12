import { storePackage } from "@/modules/products/server/packages";
import { requirePrincipal } from "@/modules/identity/server";
import { requireSameOrigin } from "@/server/http/origin";
import { enforceAccountRateLimit } from "@/server/http/rate-limit";
import { defineRoute, jsonData } from "@/server/http/route";
export const POST = defineRoute(async (request, { requestId }) => {
  requireSameOrigin(request);
  const owner = await requirePrincipal(["admin"]);
  await enforceAccountRateLimit(owner.id, "upload-package", 30, 60);
  return jsonData(await storePackage(request), requestId, { status: 201 });
});
