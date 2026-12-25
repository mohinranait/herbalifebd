/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // sharp (it resizes the pictures) needs its .dll files on Windows, which the standalone build leaves
  // out. Without them it falls back to its wasm32 version, and that one freezes the whole server when
  // several pictures are asked for at once: better one failed picture than a shop that stands still.
  outputFileTracingIncludes: { '/**': ['./node_modules/@img/sharp-win32-*/lib/*.dll'] },
  outputFileTracingExcludes: { '/**': ['./node_modules/@img/sharp-wasm32/**/*'], 'next-server': ['**/node_modules/@img/sharp-wasm32/**/*'] },
  serverExternalPackages: [
    '@prisma/orm-mongo',
    'mongodb-connection-string-url',
  ],
  devIndicators: {
    position: 'bottom-right',
  },
  images: {
    // An uploaded picture never changes under the same address: keep the resized copies a month
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      { hostname: 'images.app.goo.gl' },
      { hostname: 'res.cloudinary.com' },
      { hostname: 'cdn.prod.website-files.com' },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
      },
    ],
  },
};

export default nextConfig;
