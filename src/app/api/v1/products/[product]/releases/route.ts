import { saveRelease } from "@/modules/products/server";
import { requirePrincipal } from "@/modules/identity/server";
import { boundedJson } from "@/server/http/body";
import { requireSameOrigin } from "@/server/http/origin";
import { enforceAccountRateLimit } from "@/server/http/rate-limit";
import { defineRoute, jsonData } from "@/server/http/route";
export const POST = defineRoute<{ product: string }>(
  async (request, { params, requestId }) => {
    requireSameOrigin(request);
    const user = await requirePrincipal(["admin"]);
    await enforceAccountRateLimit(user.id, "release", 60, 60);
    const edit = request.method === "PUT";
    const result = await saveRelease(
      (await params).product,
      await boundedJson(request, 512 * 1024),
      edit,
    );
    return jsonData(result, requestId, { status: edit ? 200 : 201 });
  },
);
export const PUT = POST;
