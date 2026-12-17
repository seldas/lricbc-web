import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import DevotionReadings from "@/components/DevotionReadings";
import { pageMetadata } from "@/lib/seo";

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  path: '/devotion',
  title: '每週經文 Weekly Scripture',
  description: '每週主日讀經經文，中英對照。Weekly Sunday scripture readings in Chinese and English.',
});

export default function DevotionPage() {
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <main className="min-h-screen flex flex-col">
      <Navbar />
      <DevotionReadings initialDate={todayIso} />
      <Footer />
    </main>
  );
}
