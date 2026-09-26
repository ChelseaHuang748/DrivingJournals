import { Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  lineLimit,
  multilineTextAlignment,
  padding,
} from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";

export type LyricsActivityProps = {
  trackId: string;
  prevLine: string;
  currentLine: string;
  nextLine: string;
  isPlaying: boolean;
};

const LyricsActivity = (
  props: LyricsActivityProps,
  _environment: LiveActivityEnvironment,
) => {
  "widget";

  const currentLine =
    props.currentLine.trim() || (props.isPlaying ? "..." : "Paused");

  const lockScreenLyrics = (
    <VStack modifiers={[padding({ vertical: 20, horizontal: 16 })]}>
      <Text
        modifiers={[
          font({ size: 15, weight: "regular" }),
          foregroundStyle("#FFFFFF99"),
          lineLimit(1),
          multilineTextAlignment("leading"),
        ]}
      >
        {props.prevLine}
      </Text>
      <Text
        modifiers={[
          font({ size: 19, weight: "bold" }),
          foregroundStyle("#FFFFFF"),
          lineLimit(2),
          multilineTextAlignment("leading"),
        ]}
      >
        {currentLine}
      </Text>
      <Text
        modifiers={[
          font({ size: 15, weight: "regular" }),
          foregroundStyle("#FFFFFF99"),
          lineLimit(1),
          multilineTextAlignment("leading"),
        ]}
      >
        {props.nextLine}
      </Text>
    </VStack>
  );

  const carPlayLyrics = (
    <VStack modifiers={[padding({ vertical: 8, horizontal: 10 })]}>
      <Text
        modifiers={[
          font({ size: 13, weight: "semibold" }),
          foregroundStyle("#FFFFFF"),
          lineLimit(3),
          multilineTextAlignment("leading"),
        ]}
      >
        {currentLine}
      </Text>
      <Text
        modifiers={[
          font({ size: 11, weight: "regular" }),
          foregroundStyle("#FFFFFF99"),
          lineLimit(1),
          multilineTextAlignment("leading"),
        ]}
      >
        {props.nextLine}
      </Text>
    </VStack>
  );

  const banner = (
    <ZStack modifiers={[activityBackgroundTint("#FFFFFF1A")]}>
      {lockScreenLyrics}
    </ZStack>
  );

  const bannerSmall = (
    <ZStack modifiers={[activityBackgroundTint("#FFFFFF1A")]}>
      {carPlayLyrics}
    </ZStack>
  );

  return {
    banner,
    bannerSmall,
  };
};

export default createLiveActivity("LyricsActivity", LyricsActivity);
