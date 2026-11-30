import { Composition } from "remotion";
import { DURATION_FRAMES, FPS } from "./timeline";
import { EcoGuardVideo } from "./video";

export const RemotionRoot = () => (
    <Composition id="EcoGuard" component={EcoGuardVideo} durationInFrames={DURATION_FRAMES} fps={FPS} width={1920} height={1080} />
);
