import type { Metadata, Viewport } from "next";
import Script from "next/script";
import StyledComponentsRegistry from "@/lib/registry";
import { umamiScriptSrc, umamiWebsiteId } from "@/lib/analytics";
import { pollsMetadata, pollsViewport } from "./metadata";
import PollsClientLayout from "./client-layout";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = pollsMetadata;
export const viewport: Viewport = pollsViewport;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Toaster richColors theme="system" />
        <StyledComponentsRegistry>
          <PollsClientLayout>{children}</PollsClientLayout>
        </StyledComponentsRegistry>
        <Script
          src={umamiScriptSrc}
          data-website-id={umamiWebsiteId}
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
