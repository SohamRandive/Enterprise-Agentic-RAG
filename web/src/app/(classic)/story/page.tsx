import { StoryScroll } from "@/components/landing/StoryScroll";
import { CtaFooter, DecisionsSection, EvalSection, LayersSection, LifecycleSection, TopologySection } from "@/components/landing/Sections";
import { MotionProvider } from "@/components/ui/Reveal";

export default function Home() {
  return (
    <MotionProvider>
      <main>
        <StoryScroll />
        <div className="relative bg-ink-950">
          <LifecycleSection />
          <LayersSection />
          <DecisionsSection />
          <EvalSection />
          <TopologySection />
          <CtaFooter />
        </div>
      </main>
    </MotionProvider>
  );
}
