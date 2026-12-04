/** @type {import('next').NextConfig} */
const PARENT_CHAT = "https://madaniyalai.app.n8n.cloud/webhook/uniq";

const nextConfig = {
  async redirects() {
    return [
      // Parent chat still lives in n8n until it is rebuilt here as /parent (UI chat task).
      // Temporary (307) so the route can be replaced without browsers caching the redirect.
      { source: "/parent", destination: PARENT_CHAT, permanent: false },
      // Old teacher links (before the /teacher move) keep working.
      { source: "/login", destination: "/teacher/login", permanent: false },
      ...["messages", "reports", "meetings", "marks", "homework"].map((p) => ({
        source: `/${p}`, destination: `/teacher/${p}`, permanent: false,
      })),
    ];
  },
};

export default nextConfig;
