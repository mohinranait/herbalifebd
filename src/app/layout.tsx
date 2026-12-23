import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import ReduxProvider from "@/providers/ReduxProvider";
import { cn } from "@/lib/utils";
import { getAppSetting } from "@/lib/get-app-setting";
import ThemeStyle from "@/components/shared/ThemeStyle";

// The one font of the whole website (admin panel included)
const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getAppSetting();
 
  return (
    <html
      lang="en"
      className={cn("antialiased font-sans", geist.variable)}
      // suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ReduxProvider>
          {/* <ThemeProvider> */}
            <ThemeStyle themeColor={settings?.themeColor} />
            <Toaster />
            {children}
          {/* </ThemeProvider> */}
        </ReduxProvider>
      </body>
    </html>
  );
}
