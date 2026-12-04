import type { NextConfig } from 'next';
const development = process.env.NODE_ENV === 'development';
const config: NextConfig = {
  ...(!development ? { output: 'export' as const } : {}),
  images: { unoptimized: true },
  ...(development ? {
    env: { NEXT_PUBLIC_API_URL: '/backend' },
    async rewrites() {
      return [{ source: '/backend/api/:path*', destination: 'http://127.0.0.1:4000/api/:path*' }];
    },
  } : {}),
};
export default config;
