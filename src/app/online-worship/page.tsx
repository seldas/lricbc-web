import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getLatestVideos, getLiveStreamId } from "@/lib/youtube";
import OnlineWorshipClient from "@/components/OnlineWorshipClient";
import { pageMetadata } from "@/lib/seo";

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  path: '/online-worship',
  title: '網上崇拜 Online Worship',
  description: '週日上午 9:00（美國中部時間）YouTube 直播主日崇拜，並可觀看過往講道錄影。Watch Sunday worship live at 9:00 AM Central on YouTube, or recent recorded services.',
});
export const revalidate = 0;

export default async function OnlineWorshipPage() {
  const channelId = "UCefUbMKSUD_2YGB3tWLwsAw";
  
  // Fetch latest videos and live status
  const [videos, liveVideoId] = await Promise.all([
    getLatestVideos(channelId, 10, 'streams'),
    getLiveStreamId(channelId)
  ]);
  
  const latestVideoId = liveVideoId ?? (videos.length > 0 ? videos[0].id : null);

  return (
    <main className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <OnlineWorshipClient 
        key={liveVideoId ?? latestVideoId ?? channelId}
        channelId={channelId} 
        latestVideoId={latestVideoId} 
        liveVideoId={liveVideoId}
        initialVideos={videos}
      />
      <Footer />
    </main>
  );
}
