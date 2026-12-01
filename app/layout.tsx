import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Eizora CRO Studio — Make every visit count", description: "Evidence-led website audits and conversion improvement insights by Eizora Labs." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
