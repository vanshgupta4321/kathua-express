import AppShell from "@/components/AppShell";
import HomeFeedClient from "@/components/HomeFeedClient";
import IntroSplashGate from "@/components/IntroSplashGate";

export default function HomePage() {
  return (
    <>
      <IntroSplashGate />
      <AppShell>
        <HomeFeedClient />
      </AppShell>
    </>
  );
}
