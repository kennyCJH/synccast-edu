import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SyncCast EDU — 多裝置即時同步簡報與互動教學平台',
  description:
    '支援 PPT / PPTX / PDF 上傳與高畫質渲染，即時同步翻頁、雷射筆、畫筆標註、專注模式、隨堂快問快答與提問牆的智慧教室平台。',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0F172A',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant-TW">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-blue-600 selection:text-white">
        {children}
      </body>
    </html>
  );
}
