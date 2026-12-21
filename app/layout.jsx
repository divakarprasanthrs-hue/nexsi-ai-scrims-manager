import './globals.css';
export const metadata = {
  title: 'NEXSI ESPORTS | Scrims Manager',
  description: 'Tournament management and standings studio',
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
