import { APP_FONT, APP_FONT_MONO, HEADING_FONT } from "@/config/fonts.config";
import { Toaster } from "@/components/ui/sonner";
import CommRoot from "@/components/communication/CommRoot";
import DateYearAutofill from "@/components/common/DateYearAutofill";
import GuestMask from "@/components/common/GuestMask";
import "./globals.css";
import "./erp-theme.css";

export const metadata = {
  title: "Edox",
  description: "Edox — Record | Manage | Reconcile",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${APP_FONT.variable} ${APP_FONT_MONO.variable} ${HEADING_FONT.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
      <CommRoot>{children}</CommRoot>
      <Toaster richColors position="top-center" />
      <DateYearAutofill />
      <GuestMask />
      </body>
    </html>
  );
}
