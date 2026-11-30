/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
];

module.exports = {
  reactStrictMode: true,
  // Lets a second dev server (local chain testing) run beside the normal one.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  serverExternalPackages: ['viem', '@adraffy/ens-normalize'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  webpack: (config) => {
    config.resolve.fallback = { ...config.resolve.fallback, fs: false, net: false, tls: false, encoding: false };
    // Optional Solana and Farcaster peers of Privy. Amphora is EVM only, so they are never loaded.
    config.resolve.alias = {
      ...config.resolve.alias,
      '@solana-program/system': false,
      '@solana-program/token': false,
      '@solana/kit': false,
      '@farcaster/mini-app-solana': false,
    };
    config.externals = [...(config.externals || []), 'pino-pretty', 'lokijs', 'encoding'];
    return config;
  },
};
