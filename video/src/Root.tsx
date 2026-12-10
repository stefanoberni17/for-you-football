import { Composition } from "remotion";
import { Reel } from "./reel/Reel";
import { durataReel, FPS, montaPezzi } from "./reel/montaggio";
import type { ReelProps } from "./reel/tipi";
import { prova } from "./progetti/prova";
import { reel06 } from "./progetti/reel06";
import { FrustaProva } from "./reel/Frusta";
import { BearCrawl, BEAR_CRAWL_FRAME } from "./esercizi/BearCrawl";

// Ogni video da pubblicare = una Composition con i suoi dati in src/progetti/.
const progetti: Record<string, ReelProps> = { prova, reel06 };

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {Object.entries(progetti).map(([id, props]) => (
        <Composition
          key={id}
          id={id}
          component={Reel}
          defaultProps={props}
          fps={FPS}
          width={1080}
          height={1920}
          durationInFrames={durataReel(montaPezzi(props.pezzi))}
        />
      ))}
      <Composition
        id="frusta-prova"
        component={FrustaProva}
        fps={FPS}
        width={1080}
        height={1920}
        durationInFrames={150}
      />
      <Composition id="bear-crawl-piatto" component={BearCrawl} defaultProps={{ look: "piatto" as const }} fps={30} width={1080} height={1920} durationInFrames={BEAR_CRAWL_FRAME} />
      <Composition id="bear-crawl-studio" component={BearCrawl} defaultProps={{ look: "studio" as const }} fps={30} width={1080} height={1920} durationInFrames={BEAR_CRAWL_FRAME} />
    </>
  );
};
