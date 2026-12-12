import { z } from "zod";
import { getProductUpdate } from "@/modules/products/server";
import {
  versionSchema,
  productArchitectureSchema,
  productPlatformSchema,
  releaseChannelSchema,
} from "@/modules/products/domain/models";
import { defineRoute, jsonData } from "@/server/http/route";
import { notFoundError } from "@/server/http/errors";
import { getEnv } from "@/server/config/env";
const querySchema = z.object({
  version: versionSchema.optional(),
  channel: releaseChannelSchema.default("stable"),
  platform: productPlatformSchema.optional(),
  arch: productArchitectureSchema.optional(),
});
export const GET = defineRoute<{ product: string }>(
  async (request, { params, requestId }) => {
    const { version, channel, platform, arch } = querySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    const result = await getProductUpdate((await params).product, {
      currentVersion: version,
      channel,
      platform,
      architecture: arch,
    });
    if (!result) throw notFoundError();
    if (result.release) {
      for (const item of result.release.assets)
        item.url = new URL(item.url, getEnv().SITE_URL).href;
    }
    return jsonData(result, requestId, {
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  },
);
