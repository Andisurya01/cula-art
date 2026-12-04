import type { MetadataRoute } from "next";
import { routes, SHOP_PRIVATE_PATHS } from "@/lib/routes";
import { absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: [routes.studio.home, routes.login, ...SHOP_PRIVATE_PATHS, "/api/"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
