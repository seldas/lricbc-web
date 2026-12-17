import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: '/giving',
  title: '奉獻支持 Giving',
  description: '線上奉獻（WatersEdge）或支票奉獻（抬頭 LRICBC，P.O. Box 242642, Little Rock, AR 72223）。Ways to give to Little Rock Immanuel Chinese Baptist Church.',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
