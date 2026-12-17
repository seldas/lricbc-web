import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getPostData, getAdjacentPosts } from "@/lib/local-content";
import UpdateDetailContent from "@/components/UpdateDetailContent";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { isWorshipProgram } from "@/lib/site";

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = await getPostData(id);
  if (!post) return { title: 'Not found', robots: { index: false } };

  const title = `${post.title_zh} ${post.title_en}`.trim();
  const description = [post.excerpt_zh, post.excerpt_en].filter(Boolean).join(' ') || String(post.subtitle_zh || '');
  // Worship programs list volunteers by name, so keep them out of indexes.
  const noindex = isWorshipProgram(id);

  return {
    ...pageMetadata({ path: `/updates/${id}`, title, description, noindex }),
    openGraph: {
      type: 'article',
      url: `/updates/${id}`,
      title,
      description,
      publishedTime: String(post.publishedAt),
      siteName: 'LRICBC - 小石城以馬內利華語浸信會',
    },
  };
}

export default async function UpdateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await getPostData(id);

  if (!post) {
    return (
      <main className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-grow container mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-bold">Post not found</h1>
          <Button asChild className="mt-4">
            <Link href="/updates">Back to Updates</Link>
          </Button>
        </div>
        <Footer />
      </main>
    );
  }

  const adjacent = getAdjacentPosts(id, post.category);

  return (
    <main className="min-h-screen flex flex-col">
      <Navbar />
      <UpdateDetailContent post={post} adjacent={adjacent} />
      <Footer />
    </main>
  );
}
