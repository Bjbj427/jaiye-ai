import type { Metadata } from "next";
import "../frontend/globals.css";

export const metadata: Metadata = {
  title: "Jaiye — Ask Jide anything",
  description:
    "Jaiye is your multi-model AI assistant: free providers with automatic failover, council answers on Max and Ultra, browser research and live camera vision.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
