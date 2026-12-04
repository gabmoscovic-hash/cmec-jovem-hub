import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CMEC Jovem Hub", template: "%s · CMEC Jovem Hub" },
  description: "Gestão administrativa, institucional e estratégica do CMEC Jovem do Estado de São Paulo.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#b03a6c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
