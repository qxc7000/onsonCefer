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
  experimental: {
    /*
     * Every upload in this app is a Server Action: the payment
     * screenshot, the Writing pages, the Speaking recordings. Next caps
     * a Server Action body at 1 MB unless this says otherwise, and nginx
     * allowing 64 MB makes no difference — Next refuses it first.
     *
     * A phone camera photo of a Writing page is 2–5 MB and an iPhone
     * screenshot is often 1–3 MB, so the real exam would have failed on
     * the first page a student sent. The rehearsal never saw it: the
     * test images were small, and DEV_TIME_SCALE turned a two-minute
     * Speaking answer into four seconds of audio.
     *
     * In 16.4 this key lives under `experimental` (config-schema.js).
     */
    serverActions: { bodySizeLimit: "25mb" },
  },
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
