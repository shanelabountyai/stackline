// public: the root shell; renders no data
import './stack.css';

export const metadata = { title: 'stackline' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
