/** @type {import('next').NextConfig} */
const nextConfig = {
  // Windows sandbox processes cannot fork build workers; threads retain checks.
  experimental: { agentUpgrade: 'security', workerThreads: process.platform === 'win32', cpus: 2 },
  poweredByHeader: false,
  distDir: process.env.PRVLG_DIST_DIR || '.next',
  // Static assets are served by the CDN, never by the Next.js server function.
  outputFileTracingExcludes: {
    '/*': [
      './public/**/*',
      './.reference/**/*',
      './.backups/**/*',
      './.scene-check/**/*',
      './.tools/**/*',
      './docs/**/*',
    ],
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    ] }]
  },
  async rewrites() {
    const backendUrl = process.env.VISITOR_API_URL?.trim()
    if (!backendUrl) return []

    const backend = new URL(backendUrl)
    if (backend.protocol !== 'https:' || backend.username || backend.password ||
        backend.pathname !== '/' || backend.search || backend.hash) {
      throw new Error('VISITOR_API_URL must be the HTTPS origin of this site’s backend.')
    }

    return {
      fallback: ['visits', 'journeys'].map(resource => ({
        source: `/api/${resource}/:path*`,
        destination: `${backend.origin}/api/${resource}/:path*`,
      })),
    }
  },
}

export default nextConfig
