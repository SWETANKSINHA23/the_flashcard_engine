/** @type {import('next').NextConfig} */
const nextConfig = {
  // Tell Next.js NOT to bundle pdf-parse through webpack.
  // pdf-parse is a CJS module that reads test files from disk at import time.
  // Webpack mangling causes require("pdf-parse") to return a module object
  // instead of the function, breaking the call. External = raw Node require().
  experimental: {
    serverComponentsExternalPackages: ["pdf-parse"],
  },
};

export default nextConfig;
