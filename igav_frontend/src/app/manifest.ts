import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "I.G.A.V. Gala — Gestión de Alquiler",
    short_name: "IGAV Gala",
    description:
      "Plataforma integral de alquiler de vestidos de gala, ternos, sastrería a medida y control de lavandería.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#F6F4EE",
    theme_color: "#121110",
    lang: "es-PE",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/igav-icon.svg?v=2",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
