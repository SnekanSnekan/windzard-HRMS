/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    /*
     * Raised from Next's 10MB default because proxy.ts matches /api/:path*, so
     * every upload's body is cloned and buffered in memory to stay readable in
     * both the proxy and the route handler. The largest allowed upload is the
     * 10MB `document` kind (src/server/storage/config.ts), and a multipart
     * request carries that payload plus boundaries and headers — so with a 10MB
     * buffer a legitimate 10MB file could never arrive, and anything near the
     * limit failed at formData() with a 400 that read as "no file was sent"
     * rather than the 413 the size check exists to give.
     *
     * Keep this comfortably above UPLOAD_LIMITS' largest maxBytes. The server's
     * own validation stays the authoritative gate; this only ensures the
     * request survives long enough to reach it.
     */
    proxyClientMaxBodySize: "12mb",
  },
};

module.exports = nextConfig;
