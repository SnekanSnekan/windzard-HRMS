/** @type {import('next').NextConfig} */
const nextConfig = {
  /*
   * Kept out of the server bundle and loaded with Node's own require.
   *
   * `pdf-parse` wraps pdfjs, which resolves its worker by importing
   * `pdf.worker.mjs` relative to its own module. Bundled, that path becomes a
   * .next/server/chunks file that does not exist, and every PDF failed with
   * "Setting up fake worker failed" — DOCX was unaffected, which is what made
   * it look like a parser bug rather than a bundling one.
   *
   * `mammoth` does work bundled; it is listed alongside because it is the same
   * kind of dependency (a Node-only document reader) and externalising it
   * avoids the same class of surprise on a future upgrade.
   */
  serverExternalPackages: ["pdf-parse", "mammoth"],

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
