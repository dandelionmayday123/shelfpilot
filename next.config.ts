import { withBotId } from "botid/next/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    tsconfigPath: "tsconfig.build.json",
  },
  cacheComponents: true,
  // Parent folder also has package-lock.json; without this Turbopack picks the wrong root.
  turbopack: {
    root: import.meta.dirname,
  },
  images: {
    localPatterns: [
      {
        // Private-blob delivery proxy: /api/files/delivery?pathname=…
        pathname: "/api/files/delivery",
        search: "**",
      },
      {
        // Static public assets under /images/
        pathname: "/images/**",
      },
    ],
    remotePatterns: [
      {
        hostname: "avatar.vercel.sh",
      },
      {
        protocol: "https",
        //https://nextjs.org/docs/messages/next-image-unconfigured-host
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
};

export default withBotId(nextConfig);
