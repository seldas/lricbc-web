import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: '/about',
  title: '關於我們 About Us',
  description: '小石城以馬內利華語浸信會的聚會時間、信仰告白、異象使命與歷史：主日崇拜週日 9:00–10:20，主日學 10:30–11:30，週三禱告會，週五團契。Service times, beliefs, vision and history of Little Rock Immanuel Chinese Baptist Church.',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
