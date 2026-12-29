import type { Metadata } from "next";
import { BroadcastIntro } from "@/components/BroadcastIntro";

export const metadata: Metadata = {
  title: "Broadcast Intro Studio",
  description:
    "Cinematic 1080p 60fps motion-graphics intro for The Kathua Express with synthesized newsroom audio and direct video export.",
};

export default function IntroPage() {
  return <BroadcastIntro />;
}
