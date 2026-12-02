/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  devIndicators: false,
  allowedDevOrigins: ['localhost', '127.0.0.1', '172.24.16.1'],
};
export default nextConfig; 