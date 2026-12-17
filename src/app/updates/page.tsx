import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getSortedPostsData } from "@/lib/local-content";
import UpdatesList from "@/components/UpdatesList";
import { pageMetadata } from "@/lib/seo";

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  path: '/updates',
  title: '每週更新 Weekly Updates',
  description: '小石城以馬內利華語浸信會每週牧者信息與主日崇拜程序。Weekly pastor\'s messages and worship programs from Little Rock Immanuel Chinese Baptist Church.',
});

export default function UpdatesPage() {
  const posts = getSortedPostsData();

  return (
    <main className="min-h-screen flex flex-col">
      <Navbar />
      <UpdatesList initialPosts={posts} />
      <Footer />
    </main>
  );
}
