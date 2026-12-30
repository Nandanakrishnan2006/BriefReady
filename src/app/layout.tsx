import "./globals.css";
import { Bricolage_Grotesque, Inter, IBM_Plex_Mono } from "next/font/google";
const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--display",
});
const body = Inter({ subsets: ["latin"], variable: "--body" });
const mono = IBM_Plex_Mono({
  weight: ["400", "500"],
  subsets: ["latin"],
  variable: "--mono",
});
export const metadata = {
  title: "BriefReady · NextUs",
  description: "No Quote, No Confirmation.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={[display.variable, body.variable, mono.variable].join(" ")}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{document.documentElement.dataset.theme=localStorage.getItem("briefready:theme")==="dark"?"dark":"light"}catch{}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
