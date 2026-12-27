import { AutomationGridSection } from './components/AutomationGridSection';
import { BlueprintGridSection } from './components/BlueprintGridSection';
import { CommunityAndGuidesSection } from './components/CommunityAndGuidesSection';
import { EngineersCarouselSection } from './components/EngineersCarouselSection';
import { ExtensionReelSection } from './components/ExtensionReelSection';
import { FirewallAssistantBentoSection } from './components/FirewallAssistantBentoSection';
import { GuideWallAndStageSection } from './components/GuideWallAndStageSection';
import { HeroSection } from './components/HeroSection';
import { KeyboardMetricsSection } from './components/KeyboardMetricsSection';
import { Navbar } from './components/Navbar';
import { PreFooterKeyboardAndFooter } from './components/PreFooterKeyboardAndFooter';

export function App() {
  return (
    <div className="min-h-[100dvh] bg-[#07080a] text-white">
      <Navbar />
      <main>
        <HeroSection />
        <KeyboardMetricsSection />
        <ExtensionReelSection />
        <FirewallAssistantBentoSection />
        <EngineersCarouselSection />
        <AutomationGridSection />
        <GuideWallAndStageSection />
        <CommunityAndGuidesSection />
        <BlueprintGridSection />
      </main>
      <PreFooterKeyboardAndFooter />
    </div>
  );
}
