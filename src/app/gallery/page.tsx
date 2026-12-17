import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getGalleryEvents, toPublicGalleryEvent } from "@/lib/local-gallery";
import GalleryList from "@/components/GalleryList";
import { pageMetadata } from "@/lib/seo";

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  path: '/gallery',
  title: '教會相簿 Gallery',
  description: '教會活動相簿。Church event photos.',
  noindex: true,
});

export default async function GalleryPage() {
  const events = (await getGalleryEvents()).map(toPublicGalleryEvent);

  return (
    <main className="min-h-screen flex flex-col">
      <Navbar />
      <GalleryList initialEvents={events} />
      <Footer />
    </main>
  );
}
