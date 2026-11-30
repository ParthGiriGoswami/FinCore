import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title:"FinCore | Digital Wallet", description:"Educational simulated wallet platform" };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
