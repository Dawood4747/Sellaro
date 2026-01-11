/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@ecommerce/ui', '@ecommerce/api', '@ecommerce/database'],
  images: {
    domains: ['localhost', 'demo.localhost'],
  },
  async rewrites() {
    return [
      {
        source: '/:path*',
        destination: '/:path*',
        has: [
          {
            type: 'host',
            value: '(?<subdomain>.*)\.localhost',
          },
        ],
      },
    ]
  },
}

module.exports = nextConfig