import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Aplicação 100% autenticada e dinâmica (cookies de sessão em todas as páginas):
  // renderização por requisição, sem pré-renderização de dados.
  cacheComponents: false,
  poweredByHeader: false,
  // Upload de documentos (limite de 20 MB validado também na Server Action).
  experimental: { serverActions: { bodySizeLimit: "21mb" } },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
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
