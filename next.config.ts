import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
   * cacheComponents was on by default from create-next-app and has been turned
   * off deliberately. It is built for pages whose data is cached, and it
   * refuses three things this app needs now that papers live in a database:
   * `dynamicParams`, `dynamic = "force-dynamic"`, and reading uncached data
   * outside a Suspense boundary. A Suspense boundary is not a substitute here
   * either — inside one the response has already begun as a 200 by the time
   * `notFound()` runs, which turns a real 404 into a soft one.
   *
   * Papers are edited in the admin panel and must appear without a rebuild, so
   * fresh reads matter more than the prerendering it buys.
   */
  cacheComponents: false,
  // partialPrefetching requires cacheComponents, so it goes with it.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
