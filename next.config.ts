import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2"],
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    const umum = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "same-origin" },
    ];
    const csp = (isi: string[]) => ({ key: "Content-Security-Policy", value: isi.join("; ") });
    return [
      {
        source: "/((?!api/berkas/).*)",
        headers: [
          csp([
            "default-src 'self'",
            `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
          ]),
          ...umum,
        ],
      },
      // Bukti boleh dibingkai halaman kita sendiri untuk pratinjau.
      { source: "/api/berkas/:id", headers: [csp(["frame-ancestors 'self'"]), ...umum] },
    ];
  },
};

export default config;
