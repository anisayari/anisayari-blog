const hosts = ['app.notion.com', 'www.notion.so', 'notion.so', 'images.unsplash.com',
  'file.notion.so', 'file.notion.com', 'img.notionusercontent.com', 'pbs.twimg.com', 'abs.twimg.com']

module.exports = {
  poweredByHeader: false,
  images: {
    remotePatterns: hosts.map(hostname => ({ protocol: 'https', hostname, port: '' })),
    formats: ['image/webp'], maximumRedirects: 0,
    contentSecurityPolicy: "default-src 'none'; script-src 'none'; sandbox;"
  },
  async rewrites() {
    return [{ source: '/feed.xml', destination: '/feed' }]
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Content-Security-Policy', value: "object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'" }
    ] }]
  }
}
