import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
} from "react-native-safe-area-context";

import { formatPlaybackClock } from "@/lib/format";
import { estimateProgressMs } from "@/lib/lyrics/sync";
import {
  LYRICS_LEAD_MAX_SECONDS,
  LYRICS_LEAD_MIN_SECONDS,
  LYRICS_LEAD_STEP_SECONDS,
} from "@/lib/settings";
import type { ArtworkTheme } from "@/lib/artwork-theme";
import {
  formatLyricsSourceLabel,
  LYRICS_SOURCE_CHOICES,
  type LyricsSourceChoice,
} from "@/lib/lyrics/lyrics-meta";
import { useArtworkTheme } from "@/hooks/use-artwork-theme";
import { useNowPlayingLyrics } from "@/hooks/use-now-playing-lyrics";
import { useTabBarBottomInset } from "@/hooks/use-tab-bar-bottom-inset";
import { TAB_BAR_TOP_BORDER } from "@/components/glass-tab-bar-background";
import { useMusicSettingsStore } from "@/stores/music-settings-store";
import { useNowPlayingSyncStore } from "@/stores/now-playing-sync-store";
import { useTabBarThemeStore } from "@/stores/tab-bar-theme-store";
import { openSpotifyApp } from "@/lib/spotify/open-spotify";

const PROGRESS_TICK_MS = 250;
/** Active line sits this far down the visible lyrics area (0.5 = middle). */
const LYRICS_CENTER_RATIO = 0.4;
const TIMING_BUTTON_SIZE = 36;
const TIMING_BUTTON_GAP = 12;
const TIMING_SCREEN_PADDING = 8;
const TIMING_ZONE_WIDTH = 64;
const CONTAINER_HORIZONTAL_PADDING = 20;
/** 播放控制区顶部分隔线，中性灰 */
const PLAYBACK_SECTION_BORDER = TAB_BAR_TOP_BORDER;
const ACTIVE_LYRIC_ROW_HEIGHT = 52;
const TIMING_CONTROLS_HEIGHT = TIMING_BUTTON_SIZE * 2 + TIMING_BUTTON_GAP;

function LyricLineRow({
  text,
  isActive,
  isPast,
  isMeta,
  theme,
  onLayout,
  onPress,
  seekDisabled,
}: {
  text: string;
  isActive: boolean;
  isPast: boolean;
  isMeta?: boolean;
  theme: ArtworkTheme;
  onLayout: (event: LayoutChangeEvent) => void;
  onPress?: () => void;
  seekDisabled?: boolean;
}) {
  const content = (
    <Text
      style={[
        styles.lyricLine,
        { color: theme.textMuted },
        isMeta && styles.lyricLineMeta,
        isPast && { color: theme.textMuted, opacity: 0.35 },
        isActive && [styles.lyricLineActive, { color: theme.textPrimary }],
        isActive && isMeta && styles.lyricLineMetaActive,
      ]}
    >
      {text}
    </Text>
  );

  const canPress = onPress != null && !isMeta && !seekDisabled;

  return (
    <View onLayout={onLayout} style={styles.lyricLineWrap}>
      {canPress ? (
        <Pressable
          onPress={onPress}
          style={({ pressed }) => [
            styles.lyricLinePressable,
            pressed && styles.lyricLinePressablePressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Seek to ${text}`}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.lyricLinePressable}>{content}</View>
      )}
    </View>
  );
}

export default function NowPlayingScreen() {
  const tabBarBottomInset = useTabBarBottomInset(20);
  const scrollRef = useRef<ScrollView>(null);
  const lineOffsetsRef = useRef<number[]>([]);
  const [scrollViewportHeight, setScrollViewportHeight] = useState(0);
  const [timingControlsVisible, setTimingControlsVisible] = useState(false);
  const [sourcePickerVisible, setSourcePickerVisible] = useState(false);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const progressTrackWidthRef = useRef(0);
  const scrubRatioRef = useRef<number | null>(null);

  const {
    isAuthorized,
    isConnecting,
    isLoadingLyrics,
    isLoadingDisplayLyrics,
    isControllingPlayback,
    playback,
    displayLyrics,
    displayActiveIndex,
    displayLyricsSource,
    isDisplaySourceOverride,
    connectSpotify,
    skipToPreviousTrack,
    skipToNextTrack,
    togglePlayPause,
    toggleShuffle,
    toggleRepeatTrack,
    shuffle,
    isRepeatTrack,
    seekToProgressMs,
    selectLyricsSource,
  } = useNowPlayingLyrics();

  const playbackClock = useNowPlayingSyncStore((s) => s.playbackClock);
  const adjustLyricsLead = useMusicSettingsStore((s) => s.adjustLyricsLead);
  const lyricsLeadSeconds = useMusicSettingsStore((s) => s.lyricsLeadSeconds);
  const [displayProgressMs, setDisplayProgressMs] = useState(0);

  useEffect(() => {
    if (!playbackClock || !isAuthorized || !playback) {
      setDisplayProgressMs(0);
      return;
    }

    const updateProgress = () => {
      setDisplayProgressMs(estimateProgressMs(playbackClock));
    };

    updateProgress();
    const timer = setInterval(updateProgress, PROGRESS_TICK_MS);
    return () => clearInterval(timer);
  }, [playbackClock, isAuthorized, playback]);

  const lyricsViewportHeight = scrollViewportHeight;
  const trackId = playback?.track.id;

  const scrollActiveLineToCenter = useCallback(
    (index: number) => {
      const offset = lineOffsetsRef.current[index];
      if (offset == null || lyricsViewportHeight <= 0) return;

      const y = Math.max(
        0,
        offset - lyricsViewportHeight * LYRICS_CENTER_RATIO,
      );
      scrollRef.current?.scrollTo({ y, animated: true });
    },
    [lyricsViewportHeight],
  );

  useEffect(() => {
    if (displayLyrics.length > 0 && lyricsViewportHeight > 0) {
      scrollActiveLineToCenter(displayActiveIndex);
    }
  }, [
    displayActiveIndex,
    displayLyrics.length,
    scrollActiveLineToCenter,
    lyricsViewportHeight,
  ]);

  useEffect(() => {
    lineOffsetsRef.current = [];
  }, [trackId, displayLyricsSource, isDisplaySourceOverride]);

  const trackTitle = playback?.track.title ?? "Nothing playing";
  const trackArtist = playback?.track.artist ?? "Play music in Spotify";
  const artworkUrl = playback?.track.artworkUrl;
  const artworkTheme = useArtworkTheme(artworkUrl);
  const setTabBarOverride = useTabBarThemeStore((state) => state.setOverride);
  const clearTabBarOverride = useTabBarThemeStore((state) => state.clearOverride);
  const durationMs = playback?.track.durationMs ?? 0;
  const effectiveProgressMs =
    scrubRatio != null && durationMs > 0
      ? scrubRatio * durationMs
      : displayProgressMs;
  const progressRatio =
    durationMs > 0 ? Math.min(1, effectiveProgressMs / durationMs) : 0;
  const canControlPlayback = isAuthorized && playback != null;
  const canSeekPlayback = canControlPlayback && !isControllingPlayback;
  const isPlaying = playback?.isPlaying ?? false;
  const disabledColor = artworkTheme.controlDisabled;
  const controlColor = canControlPlayback
    ? artworkTheme.controlColor
    : disabledColor;
  const playButtonBackground = canControlPlayback
    ? artworkTheme.controlColor
    : artworkTheme.buttonBackground;
  const playButtonIconColor = canControlPlayback
    ? artworkTheme.gradientBottom
    : disabledColor;
  const modeButtonColor = (active: boolean) =>
    !canControlPlayback
      ? disabledColor
      : active
        ? controlColor
        : artworkTheme.textMuted;
  const lyricsScrollPaddingTop = Math.max(
    24,
    lyricsViewportHeight * LYRICS_CENTER_RATIO,
  );
  const lyricsScrollPaddingBottom = Math.max(
    24,
    lyricsViewportHeight * (1 - LYRICS_CENTER_RATIO),
  );
  const canUseLyricsTiming =
    displayLyrics.length > 0 && lyricsViewportHeight > 0;
  const currentSourceChoice: LyricsSourceChoice = isDisplaySourceOverride
    ? (displayLyricsSource ?? "auto")
    : "auto";
  const sourceBadgeLabel = isDisplaySourceOverride
    ? formatLyricsSourceLabel(displayLyricsSource ?? "lrclib")
    : displayLyricsSource
      ? formatLyricsSourceLabel(displayLyricsSource)
      : "Auto";

  const handleSelectLyricsSource = useCallback(
    async (choice: LyricsSourceChoice) => {
      await selectLyricsSource(choice);
      setSourcePickerVisible(false);
    },
    [selectLyricsSource],
  );

  const updateScrubFromX = useCallback(
    (locationX: number) => {
      const width = progressTrackWidthRef.current;
      if (width <= 0 || durationMs <= 0) return;
      const ratio = Math.max(0, Math.min(1, locationX / width));
      scrubRatioRef.current = ratio;
      setScrubRatio(ratio);
    },
    [durationMs],
  );

  const commitScrub = useCallback(async () => {
    const ratio = scrubRatioRef.current;
    scrubRatioRef.current = null;
    setScrubRatio(null);
    if (ratio == null || durationMs <= 0) return;
    await seekToProgressMs(ratio * durationMs);
  }, [durationMs, seekToProgressMs]);

  const progressPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => canSeekPlayback,
        onMoveShouldSetPanResponder: () => canSeekPlayback,
        onPanResponderGrant: (event) => {
          updateScrubFromX(event.nativeEvent.locationX);
        },
        onPanResponderMove: (event) => {
          updateScrubFromX(event.nativeEvent.locationX);
        },
        onPanResponderRelease: () => {
          void commitScrub();
        },
        onPanResponderTerminate: () => {
          scrubRatioRef.current = null;
          setScrubRatio(null);
        },
      }),
    [canSeekPlayback, updateScrubFromX, commitScrub],
  );

  const handleLyricPress = useCallback(
    (timeSeconds: number, isMeta?: boolean) => {
      if (!canSeekPlayback || isMeta) return;
      void seekToProgressMs(timeSeconds * 1000);
    },
    [canSeekPlayback, seekToProgressMs],
  );
  const canDelayLyrics = lyricsLeadSeconds > LYRICS_LEAD_MIN_SECONDS;
  const canAdvanceLyrics = lyricsLeadSeconds < LYRICS_LEAD_MAX_SECONDS;
  const lyricsTimingZoneRight = TIMING_SCREEN_PADDING - CONTAINER_HORIZONTAL_PADDING;
  const lyricsTimingControlsTop =
    lyricsViewportHeight * LYRICS_CENTER_RATIO +
    ACTIVE_LYRIC_ROW_HEIGHT / 2 -
    TIMING_CONTROLS_HEIGHT / 2;
  const lyricsTimingControlsRight =
    lyricsTimingZoneRight + (TIMING_ZONE_WIDTH - TIMING_BUTTON_SIZE) / 2;

  useEffect(() => {
    setTimingControlsVisible(false);
    setSourcePickerVisible(false);
  }, [trackId]);

  const handleOpenInSpotify = useCallback(async () => {
    try {
      await openSpotifyApp();
    } catch {
      // Spotify may not be installed.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setTabBarOverride({
        activeTintColor: artworkTheme.controlColor,
        inactiveTintColor: artworkTheme.textMuted,
        backgroundColor: "transparent",
      });

      return () => {
        clearTabBarOverride();
        setTimingControlsVisible(false);
        setSourcePickerVisible(false);
      };
    }, [artworkTheme, setTabBarOverride, clearTabBarOverride]),
  );

  return (
    <LinearGradient
      colors={[
        artworkTheme.gradientTop,
        artworkTheme.gradientTop,
        artworkTheme.gradientBottom,
      ]}
      locations={[0, 0.38, 1]}
      style={styles.safeArea}
    >
      <SafeAreaView style={styles.safeAreaInner} edges={["top"]}>
        <View style={styles.container}>
          {!isAuthorized ? (
            <Pressable
              onPress={connectSpotify}
              disabled={isConnecting}
              style={styles.connectButton}
            >
              {isConnecting ? (
                <ActivityIndicator color="#121212" />
              ) : (
                <Text style={styles.connectButtonText}>Connect Spotify</Text>
              )}
            </Pressable>
          ) : null}

          <View style={styles.playerCard}>
            <View style={styles.playerRow}>
              <View style={styles.artworkPlaceholder}>
                {artworkUrl ? (
                  <Image
                    source={{ uri: artworkUrl }}
                    style={styles.artworkImage}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={[styles.artworkIcon, { color: artworkTheme.textMuted }]}>
                    ♪
                  </Text>
                )}
              </View>

              <View style={styles.trackInfo}>
                <Text
                  style={[styles.trackTitle, { color: artworkTheme.textPrimary }]}
                  numberOfLines={2}
                >
                  {isAuthorized ? trackTitle : "Not connected"}
                </Text>
                <Text
                  style={[styles.trackArtist, { color: artworkTheme.textSecondary }]}
                  numberOfLines={1}
                >
                  {isAuthorized
                    ? trackArtist
                    : "Connect Spotify to see now playing"}
                </Text>
                {isAuthorized && playback ? (
                  <View style={styles.lyricsMetaRow}>
                    <Pressable
                      onPress={() => setSourcePickerVisible(true)}
                      style={({ pressed }) => [
                        styles.lyricsSourceBadge,
                        {
                          backgroundColor: artworkTheme.buttonBackground,
                          borderColor: artworkTheme.borderColor,
                        },
                        isDisplaySourceOverride && styles.lyricsSourceBadgeOverride,
                        pressed && styles.lyricsSourceBadgePressed,
                      ]}
                      accessibilityLabel="Choose lyrics source"
                    >
                      <Text
                        style={[
                          styles.lyricsSourceBadgeText,
                          { color: artworkTheme.textSecondary },
                        ]}
                      >
                        {sourceBadgeLabel}
                        {isDisplaySourceOverride ? " · preview" : ""}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        void handleOpenInSpotify();
                      }}
                      style={({ pressed }) => [
                        styles.openSpotifyButton,
                        pressed && styles.openSpotifyButtonPressed,
                      ]}
                      accessibilityLabel="Open Spotify"
                    >
                      <MaterialCommunityIcons
                        name="spotify"
                        size={20}
                        color="#1DB954"
                      />
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.openSpotifyRow}>
                    <Pressable
                      onPress={() => {
                        void handleOpenInSpotify();
                      }}
                      style={({ pressed }) => [
                        styles.openSpotifyButton,
                        pressed && styles.openSpotifyButtonPressed,
                      ]}
                      accessibilityLabel="Open Spotify"
                    >
                      <MaterialCommunityIcons
                        name="spotify"
                        size={22}
                        color="#1DB954"
                      />
                    </Pressable>
                  </View>
                )}
              </View>
            </View>
          </View>

          <View style={styles.lyricsSection}>
          {canUseLyricsTiming ? (
            <Pressable
              style={[
                styles.lyricsTimingZone,
                { right: lyricsTimingZoneRight },
              ]}
              onPress={() => {
                if (!timingControlsVisible) {
                  setTimingControlsVisible(true);
                } else {
                  setTimingControlsVisible(false);
                }
              }}
              accessibilityLabel={
                timingControlsVisible
                  ? "Hide lyrics timing controls"
                  : "Show lyrics timing controls"
              }
            />
          ) : null}
          {canUseLyricsTiming && timingControlsVisible ? (
            <>
              <Pressable
                style={[
                  styles.lyricsTimingDismissArea,
                  { right: lyricsTimingZoneRight + TIMING_ZONE_WIDTH },
                ]}
                onPress={() => setTimingControlsVisible(false)}
                accessibilityLabel="Hide lyrics timing controls"
              />
              <View
                style={[
                  styles.lyricsTimingControls,
                  {
                    top: lyricsTimingControlsTop,
                    right: lyricsTimingControlsRight,
                  },
                ]}
              >
                <Pressable
                  onPress={() => adjustLyricsLead(-LYRICS_LEAD_STEP_SECONDS)}
                  disabled={!canDelayLyrics}
                  style={({ pressed }) => [
                    styles.lyricsTimingButton,
                    { backgroundColor: artworkTheme.buttonBackground },
                    !canDelayLyrics && styles.lyricsTimingButtonDisabled,
                    pressed &&
                      canDelayLyrics &&
                      styles.lyricsTimingButtonPressed,
                  ]}
                  accessibilityLabel="Move lyrics up"
                >
                  <Text
                    style={[
                      styles.lyricsTimingButtonText,
                      { color: artworkTheme.controlColor },
                    ]}
                  >
                    +
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => adjustLyricsLead(LYRICS_LEAD_STEP_SECONDS)}
                  disabled={!canAdvanceLyrics}
                  style={({ pressed }) => [
                    styles.lyricsTimingButton,
                    { backgroundColor: artworkTheme.buttonBackground },
                    !canAdvanceLyrics && styles.lyricsTimingButtonDisabled,
                    pressed && canAdvanceLyrics && styles.lyricsTimingButtonPressed,
                  ]}
                  accessibilityLabel="Move lyrics down"
                >
                  <Text
                    style={[
                      styles.lyricsTimingButtonText,
                      { color: artworkTheme.controlColor },
                    ]}
                  >
                    −
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
          {!isAuthorized ? (
            <View style={styles.lyricsEmpty}>
              <Text style={[styles.lyricsEmptyText, { color: artworkTheme.textMuted }]}>
                Lyrics will appear here after you connect Spotify.
              </Text>
            </View>
          ) : isLoadingLyrics && displayLyrics.length === 0 ? (
            <View style={styles.lyricsEmpty}>
              <ActivityIndicator color={artworkTheme.controlColor} />
            </View>
          ) : !playback ? (
            <View style={styles.lyricsEmpty}>
              <Text style={[styles.lyricsEmptyText, { color: artworkTheme.textMuted }]}>
                Open Spotify and start playing a song.
              </Text>
            </View>
          ) : displayLyrics.length === 0 ? (
            <View style={styles.lyricsEmpty}>
              <Text style={[styles.lyricsEmptyText, { color: artworkTheme.textMuted }]}>
                No synced lyrics found for this track.
              </Text>
            </View>
          ) : (
            <>
              {isLoadingDisplayLyrics ? (
                <View style={styles.lyricsLoadingOverlay}>
                  <ActivityIndicator color={artworkTheme.controlColor} />
                </View>
              ) : null}
            <ScrollView
              ref={scrollRef}
              style={styles.lyricsScroll}
              contentContainerStyle={{
                paddingTop: lyricsScrollPaddingTop,
                paddingBottom: lyricsScrollPaddingBottom,
                paddingHorizontal: 8,
              }}
              scrollEnabled={!timingControlsVisible}
              pointerEvents={timingControlsVisible ? "none" : "auto"}
              onLayout={(event) => {
                setScrollViewportHeight(event.nativeEvent.layout.height);
              }}
              showsVerticalScrollIndicator={false}
            >
              {displayLyrics.map((line, index) => (
                <LyricLineRow
                  key={`${line.time}-${index}`}
                  text={line.text}
                  isMeta={line.isMeta}
                  isActive={index === displayActiveIndex}
                  isPast={index < displayActiveIndex}
                  theme={artworkTheme}
                  seekDisabled={!canSeekPlayback || timingControlsVisible}
                  onPress={() => handleLyricPress(line.time, line.isMeta)}
                  onLayout={(event) => {
                    lineOffsetsRef.current[index] = event.nativeEvent.layout.y;
                    if (index === displayActiveIndex) {
                      scrollActiveLineToCenter(index);
                    }
                  }}
                />
              ))}
            </ScrollView>
            </>
          )}
          </View>

          <View style={styles.bottomDock}>
            <View style={styles.playbackSection}>
            <View
              style={[
                styles.playbackBar,
                {
                  borderTopColor: PLAYBACK_SECTION_BORDER,
                },
              ]}
            >
          <View style={styles.progressBlock}>
            <View
              style={styles.progressTrackHit}
              onLayout={(event) => {
                progressTrackWidthRef.current = event.nativeEvent.layout.width;
              }}
              {...progressPanResponder.panHandlers}
            >
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: artworkTheme.progressTrack },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: canControlPlayback
                        ? `${progressRatio * 100}%`
                        : "0%",
                      backgroundColor: controlColor,
                    },
                  ]}
                />
              </View>
            </View>
            <View style={styles.progressTimes}>
              <Text
                style={[
                  styles.progressTimeText,
                  { color: artworkTheme.textSecondary },
                  !canControlPlayback && styles.progressTimeTextDisabled,
                ]}
              >
                {canControlPlayback
                  ? formatPlaybackClock(effectiveProgressMs)
                  : "--:--"}
              </Text>
              <Text
                style={[
                  styles.progressTimeText,
                  { color: artworkTheme.textSecondary },
                  !canControlPlayback && styles.progressTimeTextDisabled,
                ]}
              >
                {canControlPlayback ? formatPlaybackClock(durationMs) : "--:--"}
              </Text>
            </View>
          </View>

          <View style={styles.transportRow}>
            <Pressable
              onPress={() => toggleShuffle()}
              disabled={!canControlPlayback || isControllingPlayback}
              style={({ pressed }) => [
                styles.transportButton,
                styles.transportButtonMode,
                !canControlPlayback && styles.transportButtonDisabled,
                pressed && canControlPlayback && styles.transportButtonPressed,
              ]}
              accessibilityLabel={shuffle ? "Disable shuffle" : "Enable shuffle"}
            >
              <Ionicons
                name="shuffle"
                size={22}
                color={modeButtonColor(shuffle)}
              />
            </Pressable>

            <Pressable
              onPress={() => skipToPreviousTrack()}
              disabled={!canControlPlayback || isControllingPlayback}
              style={({ pressed }) => [
                styles.transportButton,
                !canControlPlayback && styles.transportButtonDisabled,
                pressed && canControlPlayback && styles.transportButtonPressed,
              ]}
              accessibilityLabel="Previous track"
            >
              <Ionicons name="play-skip-back" size={26} color={controlColor} />
            </Pressable>

            <Pressable
              onPress={() => togglePlayPause()}
              disabled={!canControlPlayback || isControllingPlayback}
              style={({ pressed }) => [
                styles.transportButton,
                styles.transportButtonPrimary,
                { backgroundColor: playButtonBackground },
                !canControlPlayback && styles.transportButtonDisabled,
                pressed && canControlPlayback && styles.transportButtonPressed,
              ]}
              accessibilityLabel={isPlaying ? "Pause" : "Play"}
            >
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={30}
                color={playButtonIconColor}
                style={!isPlaying ? styles.playIcon : undefined}
              />
            </Pressable>

            <Pressable
              onPress={() => skipToNextTrack()}
              disabled={!canControlPlayback || isControllingPlayback}
              style={({ pressed }) => [
                styles.transportButton,
                !canControlPlayback && styles.transportButtonDisabled,
                pressed && canControlPlayback && styles.transportButtonPressed,
              ]}
              accessibilityLabel="Next track"
            >
              <Ionicons
                name="play-skip-forward"
                size={26}
                color={controlColor}
              />
            </Pressable>

            <Pressable
              onPress={() => toggleRepeatTrack()}
              disabled={!canControlPlayback || isControllingPlayback}
              style={({ pressed }) => [
                styles.transportButton,
                styles.transportButtonMode,
                !canControlPlayback && styles.transportButtonDisabled,
                pressed && canControlPlayback && styles.transportButtonPressed,
              ]}
              accessibilityLabel={
                isRepeatTrack ? "Disable repeat" : "Enable repeat one"
              }
            >
              <Ionicons
                name="repeat"
                size={22}
                color={modeButtonColor(isRepeatTrack)}
              />
            </Pressable>
          </View>
            </View>
            </View>
            <View
              style={[
                styles.tabBarSpacer,
                { height: tabBarBottomInset },
              ]}
            />
          </View>
        </View>

        <Modal
          visible={sourcePickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setSourcePickerVisible(false)}
        >
          <Pressable
            style={styles.sourcePickerBackdrop}
            onPress={() => setSourcePickerVisible(false)}
          >
            <Pressable
              style={[
                styles.sourcePickerSheet,
                { backgroundColor: artworkTheme.gradientTop },
              ]}
              onPress={() => {}}
            >
              <Text
                style={[
                  styles.sourcePickerTitle,
                  { color: artworkTheme.textPrimary },
                ]}
              >
                Lyrics source
              </Text>
              <Text
                style={[
                  styles.sourcePickerHint,
                  { color: artworkTheme.textMuted },
                ]}
              >
                Preview only for this track. Live Activity keeps auto order.
              </Text>
              {LYRICS_SOURCE_CHOICES.map((option) => {
                const selected = currentSourceChoice === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => handleSelectLyricsSource(option.value)}
                    style={({ pressed }) => [
                      styles.sourcePickerOption,
                      {
                        backgroundColor: selected
                          ? artworkTheme.buttonBackground
                          : "transparent",
                        borderColor: artworkTheme.borderColor,
                      },
                      pressed && styles.sourcePickerOptionPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.sourcePickerOptionText,
                        {
                          color: selected
                            ? artworkTheme.textPrimary
                            : artworkTheme.textSecondary,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                    {selected ? (
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={artworkTheme.controlColor}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  safeAreaInner: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  openSpotifyButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  openSpotifyButtonPressed: {
    opacity: 0.7,
  },
  connectButton: {
    alignSelf: "stretch",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "#1DB954",
  },
  connectButtonText: {
    color: "#121212",
    fontSize: 16,
    fontWeight: "700",
  },
  playerCard: {
    paddingVertical: 8,
    marginBottom: 4,
  },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  artworkPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 10,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  artworkImage: {
    width: 80,
    height: 80,
  },
  artworkIcon: {
    fontSize: 32,
    lineHeight: 40,
  },
  trackInfo: {
    flex: 1,
  },
  trackTitle: {
    textAlign: "left",
    marginBottom: 4,
    fontSize: 20,
    fontWeight: "700",
  },
  trackArtist: {
    textAlign: "left",
    fontSize: 16,
  },
  lyricsMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    gap: 8,
  },
  openSpotifyRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 8,
  },
  lyricsSourceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  lyricsSourceBadgeOverride: {
    borderWidth: 1,
  },
  lyricsSourceBadgePressed: {
    opacity: 0.75,
  },
  lyricsSourceBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  lyricsLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 4,
  },
  sourcePickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "flex-end",
  },
  sourcePickerSheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
  },
  sourcePickerTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
  },
  sourcePickerHint: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  sourcePickerOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  sourcePickerOptionPressed: {
    opacity: 0.8,
  },
  sourcePickerOptionText: {
    fontSize: 16,
    fontWeight: "500",
  },
  lyricsSection: {
    flex: 1,
    minHeight: 120,
    position: "relative",
  },
  lyricsTimingZone: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: TIMING_ZONE_WIDTH,
    zIndex: 1,
  },
  lyricsTimingDismissArea: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
  },
  lyricsTimingControls: {
    position: "absolute",
    zIndex: 3,
    gap: TIMING_BUTTON_GAP,
  },
  lyricsTimingButton: {
    width: TIMING_BUTTON_SIZE,
    height: TIMING_BUTTON_SIZE,
    borderRadius: TIMING_BUTTON_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  lyricsTimingButtonDisabled: {
    opacity: 0.35,
  },
  lyricsTimingButtonPressed: {
    opacity: 0.7,
  },
  lyricsTimingButtonText: {
    fontSize: 20,
    lineHeight: 22,
    fontWeight: "600",
  },
  lyricsScroll: {
    flex: 1,
  },
  lyricLineWrap: {
    paddingVertical: 10,
  },
  lyricLinePressable: {
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  lyricLinePressablePressed: {
    opacity: 0.75,
  },
  lyricLine: {
    fontSize: 18,
    lineHeight: 28,
    textAlign: "center",
  },
  lyricLineActive: {
    fontSize: 22,
    lineHeight: 32,
    fontWeight: "700",
    opacity: 1,
  },
  lyricLineMeta: {
    fontSize: 14,
    lineHeight: 22,
    opacity: 0.55,
  },
  lyricLineMetaActive: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600",
    opacity: 0.85,
  },
  lyricsEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  lyricsEmptyText: {
    textAlign: "center",
    lineHeight: 24,
  },
  bottomDock: {
    flexShrink: 0,
    marginHorizontal: -CONTAINER_HORIZONTAL_PADDING,
  },
  playbackSection: {
    paddingHorizontal: CONTAINER_HORIZONTAL_PADDING,
    backgroundColor: "transparent",
  },
  tabBarSpacer: {
    width: "100%",
  },
  playbackBar: {
    flexShrink: 0,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  progressBlock: {
    width: "100%",
    marginBottom: 4,
  },
  progressTrackHit: {
    paddingVertical: 10,
    justifyContent: "center",
  },
  progressTrack: {
    height: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: 4,
    borderRadius: 999,
  },
  progressTimes: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  progressTimeText: {
    fontSize: 12,
  },
  progressTimeTextDisabled: {
    opacity: 0.35,
  },
  transportRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 28,
    paddingHorizontal: 8,
  },
  transportButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  transportButtonPrimary: {
    width: 62,
    height: 62,
    borderRadius: 31,
  },
  transportButtonMode: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  transportButtonDisabled: {
    opacity: 0.45,
  },
  transportButtonPressed: {
    opacity: 0.7,
  },
  playIcon: {
    marginLeft: 3,
  },
});
