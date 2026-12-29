import type { Metadata } from "next";
import PodcastDirectRedirect from "@/components/PodcastDirectRedirect";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ||
  "https://kathua-express.vercel.app";

const OG_IMAGE_URL = `${SITE_URL}/images/rj-rajesh-podcast-poster.jpg`;

export const metadata: Metadata = {
  title: "Apply — RJ Rajesh Podcast",
  description:
    "Be our next featured guest on the RJ Rajesh Podcast. Tap Apply Now to connect directly on WhatsApp.",
  openGraph: {
    title: "Be Our Next Guest — RJ Rajesh Podcast",
    description:
      "Tap Apply Now to connect directly with the RJ Rajesh Podcast team on WhatsApp (+91 98581 23453).",
    type: "website",
    url: `${SITE_URL}/podcast`,
    siteName: "The Kathua Express",
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1080,
        height: 1920,
        alt: "RJ Rajesh Podcast — Apply to be our next guest",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Be Our Next Guest — RJ Rajesh Podcast",
    description: "Tap Apply Now to connect directly on WhatsApp.",
    images: [OG_IMAGE_URL],
  },
};

export default function PodcastPage() {
  return <PodcastDirectRedirect />;
}
