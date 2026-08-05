import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "مزاد طار",
    short_name: "مزاد طار",
    description: "منصة مزادات السيارات في المملكة العربية السعودية",
    start_url: "/",
    display: "standalone",
    background_color: "#001f1d",
    theme_color: "#087b69",
    lang: "ar",
    dir: "rtl",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
