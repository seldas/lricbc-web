import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: '/contact',
  title: '聯繫我們 Contact',
  description: '地址：9701 W Markham St, Little Rock, AR 72205。電話 (405) 637-5635，電郵 chinesechurch@lricbc.org。Address, phone, email and map for Little Rock Immanuel Chinese Baptist Church.',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
