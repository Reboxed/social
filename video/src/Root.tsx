import { CalculateMetadataFunction, Composition } from "remotion";
import { BARS, barFrames, Promo, PromoProps } from "./Promo";

// Duration follows the music tempo: 13 bars.
const calculateMetadata: CalculateMetadataFunction<PromoProps> = ({ props }) => ({
  durationInFrames: barFrames(BARS, props.bpm, 30),
});

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Promo"
    component={Promo}
    fps={30}
    width={1080}
    height={1920}
    durationInFrames={731}
    calculateMetadata={calculateMetadata}
    defaultProps={{
      bpm: 128,
      music: "dance-the-night-away-ii.mp3",
      hook: { line1: "Ton logiciel DJ.", line2: "Sans abonnement.", small: ["Sans compte.", "Sans pub."] },
      scenes: [
        { kicker: "MIXE", color: "green", line1: "Branche ton contrôleur.", line2: "Mixe sur ton PC.", shot: "deck" },
        { kicker: "STEMS PAR IA", color: "pink", line1: "Coupe la voix.", line2: "Garde le kick.", shot: "stems" },
        { kicker: "PRÉPARE", color: "orange", line1: "Tags, cues, playlists.", line2: "Rangés pour toi.", shot: "autotag" },
        { kicker: "PAROLES SYNCHRO", color: "blue", line1: "Le karaoké.", line2: "Sur un 2ᵉ écran.", shot: "lyrics" },
      ],
      outro: { line1: "Prépare tes morceaux.", line2: "Mixe sur ton PC.", offer: "jusqu’au 31 janvier", offerSmall: "puis 5 € une fois, à vie" },
    }}
  />
);
