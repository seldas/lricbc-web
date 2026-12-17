import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  allowedDevOrigins: ["*"],
  experimental: {
    serverActions: {
      allowedOrigins: ["192.168.86.31:3000"],
      bodySizeLimit: "10mb",
    },
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  // Temporarily redirect Special Events pages to home while improving them
  async redirects() {
    return [
      {
        source: '/special-event',
        destination: '/',
        permanent: false,
      },
      {
        source: '/special-event/:path*',
        destination: '/',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
