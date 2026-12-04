import "./globals.css";

export const metadata = {
  title: "Finova - Personal Finance",
  description: "Modern personal financial management dashboard",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
