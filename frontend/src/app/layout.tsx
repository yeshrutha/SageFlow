import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Outfit } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

const display = Outfit({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "SageFlow - End-to-End AWS MLOps Pipeline Dashboard",
  description: "Automatically validate data, train models, evaluate performance, deploy only the best model, and monitor everything on AWS with zero manual intervention.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full">
      <body className={`${sans.variable} ${display.variable} min-h-full bg-[#030407] text-[#f0f3fa] antialiased selection:bg-[#6c63ff]/30 selection:text-white`}>
        {children}
      </body>
    </html>
  );
}
