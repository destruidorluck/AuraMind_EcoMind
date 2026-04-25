import type { NextConfig } from "next";

const readEnv = (...values: Array<string | undefined>) =>
  values.find((value) => String(value || "").trim().length > 0)?.trim() || "";

const normalizeUrl = (value: string) => value.trim().replace(/\/+$/, "");

const publicEnv = {
  NEXT_PUBLIC_SUPABASE_URL: normalizeUrl(
    readEnv(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.VITE_SUPABASE_URL),
  ),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: readEnv(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    process.env.VITE_SUPABASE_ANON_KEY,
  ),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: readEnv(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.VITE_SUPABASE_ANON_KEY,
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  ),
  NEXT_PUBLIC_SUPABASE_AVATAR_BUCKET: readEnv(
    process.env.NEXT_PUBLIC_SUPABASE_AVATAR_BUCKET,
    process.env.VITE_SUPABASE_AVATAR_BUCKET,
  ),
  NEXT_PUBLIC_SUPABASE_PROFILES_TABLE: readEnv(
    process.env.NEXT_PUBLIC_SUPABASE_PROFILES_TABLE,
    process.env.VITE_SUPABASE_PROFILES_TABLE,
  ),
  NEXT_PUBLIC_SUPABASE_AVATAR_PREFIX: readEnv(
    process.env.NEXT_PUBLIC_SUPABASE_AVATAR_PREFIX,
    process.env.VITE_SUPABASE_AVATAR_PREFIX,
  ),
  NEXT_PUBLIC_RECAPTCHA_SITE_KEY: readEnv(
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY,
    process.env.VITE_RECAPTCHA_SITE_KEY,
  ),
  NEXT_PUBLIC_AURAMIND_API_URL: normalizeUrl(
    readEnv(process.env.NEXT_PUBLIC_AURAMIND_API_URL, process.env.VITE_AURAMIND_API_URL),
  ),
  NEXT_PUBLIC_AURAMIND_MOBILE_API_URL: normalizeUrl(
    readEnv(process.env.NEXT_PUBLIC_AURAMIND_MOBILE_API_URL, process.env.VITE_AURAMIND_MOBILE_API_URL),
  ),
  NEXT_PUBLIC_AURAMIND_TS_API_URL: normalizeUrl(
    readEnv(process.env.NEXT_PUBLIC_AURAMIND_TS_API_URL, process.env.VITE_AURAMIND_TS_API_URL),
  ),
  NEXT_PUBLIC_AURAMIND_PROXY_TARGET: normalizeUrl(
    readEnv(process.env.NEXT_PUBLIC_AURAMIND_PROXY_TARGET, process.env.VITE_AURAMIND_PROXY_TARGET),
  ),
};

const proxyTarget = normalizeUrl(
  readEnv(
    process.env.AURAMIND_PROXY_TARGET,
    process.env.NEXT_PUBLIC_AURAMIND_PROXY_TARGET,
    process.env.VITE_AURAMIND_PROXY_TARGET,
  ),
);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: publicEnv,
  experimental: {
    optimizePackageImports: ["lucide-react", "@mui/icons-material"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
  async rewrites() {
    if (!proxyTarget) {
      return [];
    }

    return [
      {
        source: "/api/:path*",
        destination: `${proxyTarget}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
