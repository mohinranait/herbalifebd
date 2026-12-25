/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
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
