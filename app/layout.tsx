import "./globals.css";
import "./theme.css";

export const metadata = { title: "UniQ · Unique School System" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
