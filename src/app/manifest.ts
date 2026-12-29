import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The Kathua Express — Local News & Civic Utility",
    short_name: "The Kathua Express",
    description:
      "The Kathua Express — trusted hyperlocal news, NH-44 traffic & power alerts, Awaaz Kathua citizen tracker, and verified official updates.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF9F6",
    theme_color: "#C81E1E",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/images/kathua-express-mic-logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "any",
      },
      {
        src: "/images/kathua-express-mic-logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "maskable",
      },
    ],
  };
}
