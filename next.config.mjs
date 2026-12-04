/** @type {import('next').NextConfig} */

const nextConfig = {
  // Parent chat page (static, from the n8n design) served at /parent.
  async rewrites() {
    return [{ source: "/parent", destination: "/parent.html" }];
  },
  async redirects() {
    return [
      // Old teacher links (before the /teacher move) keep working.
      { source: "/login", destination: "/teacher/login", permanent: false },
      ...["messages", "reports", "meetings", "marks", "homework"].map((p) => ({
        source: `/${p}`, destination: `/teacher/${p}`, permanent: false,
      })),
    ];
  },
};

export default nextConfig;
