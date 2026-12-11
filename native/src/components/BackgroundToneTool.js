// Lets residents adjust the background gradient and individual glass surfaces.
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { defaultAppearance, parseToneColor, tonePresets, useAppearance } from "../context/AppearanceContext";
import { initialGlassTint, useGlassAppearance } from "../context/GlassAppearanceContext";
import { theme } from "../theme";
import { BackgroundToneSlider } from "./BackgroundToneSlider";
import { GlassSurface } from "./GlassSurface";

const copy = {
  en: {
    title: "Background tone", close: "Close background tone", white: "White", silver: "Silver", blue: "Blue", warm: "Warm",
    green: "Green", violet: "Violet", hex: "Custom color", strength: "Tint strength", brightness: "Brightness",
    top: "Top", bottom: "Bottom", position: "Gradient position", range: "Gradient range",
    reset: "Reset appearance", invalid: "Enter a six-digit hex color.",
    background: "Background", glass: "Glass frames", frame: "Choose frame", frameColor: "Frame color",
    frameIntensity: "Tint strength", frameReset: "Restore this frame", noFrames: "No glass frames on this page.",
  },
  zh: {
    title: "背景调色", close: "关闭背景调色", white: "纯白", silver: "银灰", blue: "冷蓝", warm: "暖砂",
    green: "淡绿", violet: "浅紫", hex: "自定义色值", strength: "染色强度", brightness: "亮度",
    top: "顶部", bottom: "底部", position: "渐变位置", range: "渐变范围",
    reset: "恢复默认配色", invalid: "请输入六位十六进制色值。",
    background: "背景", glass: "玻璃框", frame: "选择框架", frameColor: "框架颜色",
    frameIntensity: "着色强度", frameReset: "恢复此框默认", noFrames: "此页暂无可调玻璃框。",
  },
};

export function BackgroundToneButton({ language, onPress, expanded, style }) {
  const labels = copy[language] || copy.en;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={labels.title}
      aria-expanded={Platform.OS === "web" ? expanded : undefined}
      accessibilityState={{ expanded }} onPress={onPress} style={style}
    >
      <View aria-hidden style={styles.sun}>
        {[0, 45, 90, 135].map(degree => (
          <View key={degree} style={[styles.ray, { transform: [{ rotate: degree + "deg" }] }]} />
        ))}
        <View style={styles.sunCenter} />
      </View>
    </Pressable>
  );
}

export function BackgroundToneTool({ language, onClose }) {
  const labels = copy[language] || copy.en;
  const [mode, setMode] = useState("background");
  const { appearance, updateTone, updateGradient, resetAppearance } = useAppearance();
  const [region, setRegion] = useState("top");
  const tone = appearance[region];
  const [draft, setDraft] = useState(tone.color);
  const [editingEnded, setEditingEnded] = useState(false);
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const top = insets.top + (height < 500 ? 60 : 66);
  const pageInset = width >= 760 && height >= 500 ? 32 : width < 360 ? 14 : 20;
  const right = Math.max(pageInset, insets.right, (width - 1200) / 2 + 32);
  const invalid = editingEnded && !parseToneColor(draft);
  const closeOnEscape = Platform.OS === "web" ? {
    onKeyDown: event => { if (event.key === "Escape") onClose(); },
  } : {};

  function selectRegion(nextRegion) {
    setRegion(nextRegion);
    setDraft(appearance[nextRegion].color);
    setEditingEnded(false);
  }

  function selectPreset(preset) {
    updateTone(region, { color: preset.color, strength: preset.strength, brightness: 100 });
    setDraft(preset.color);
    setEditingEnded(false);
  }

  function reset() {
    resetAppearance();
    setDraft(defaultAppearance[region].color);
    setEditingEnded(false);
  }

  function editColor(value) {
    setDraft(value.toUpperCase());
    setEditingEnded(false);
    const color = parseToneColor(value);
    if (color) updateTone(region, previous => ({ color, strength: previous.strength || 48 }));
  }

  return (
    <View pointerEvents="box-none" style={[styles.layer, { paddingTop: top, paddingRight: right }]}>
      <View accessibilityRole={Platform.OS === "web" ? "dialog" : undefined}
        accessibilityLabel={labels.title} {...closeOnEscape}
        style={[styles.panel, { maxHeight: Math.max(140, height - top - insets.bottom - 18) }]}
      >
        <GlassSurface variant="dialog" radius={theme.radius.card} />
        <View pointerEvents="none" aria-hidden style={styles.contentTint} />
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={styles.content}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>{labels.title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={labels.close} onPress={onClose} style={styles.close}>
              <Text aria-hidden style={styles.closeGlyph}>×</Text>
            </Pressable>
          </View>

          <View style={styles.regions} accessibilityRole="tablist">
            {["background", "glass"].map(option => (
              <Pressable key={option} accessibilityRole="tab" accessibilityState={{ selected: option === mode }}
                onPress={() => setMode(option)} style={[styles.region, option === mode && styles.regionSelected]}>
                <Text style={[styles.regionLabel, option === mode && styles.regionLabelSelected]}>{labels[option]}</Text>
              </Pressable>
            ))}
          </View>

          {mode === "glass" ? <GlassFrameControls labels={labels} /> : <>
            <View style={styles.regions}>
              {["top", "bottom"].map(option => (
                <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: option === region }}
                  onPress={() => selectRegion(option)} style={[styles.region, option === region && styles.regionSelected]}>
                  <View style={[styles.regionSwatch, { backgroundColor: appearance[option].color }]} aria-hidden />
                  <Text style={[styles.regionLabel, option === region && styles.regionLabelSelected]}>{labels[option]}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.presets}>
              {tonePresets.map(preset => {
                const selected = preset.color === tone.color && preset.strength === tone.strength && tone.brightness === 100;
                return (
                  <Pressable key={preset.id} accessibilityRole="button" accessibilityState={{ selected }}
                    onPress={() => selectPreset(preset)} style={[styles.preset, selected && styles.presetSelected]}
                  >
                    <View style={[styles.swatch, { backgroundColor: preset.swatch || preset.color }]} aria-hidden />
                    <Text style={styles.presetLabel}>{labels[preset.id]}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.colorRow}>
              <Text style={styles.label}>{labels.hex}</Text>
              <TextInput accessibilityLabel={labels.hex} autoCapitalize="characters" autoCorrect={false}
                maxLength={7} value={draft} placeholder="#RRGGBB" placeholderTextColor={theme.colors.inkMuted}
                onChangeText={editColor} onBlur={() => setEditingEnded(true)} style={[styles.field, invalid && styles.fieldInvalid]}
              />
            </View>
            {invalid && <Text accessibilityLiveRegion="polite" style={styles.error}>{labels.invalid}</Text>}

            <ToneAmount label={labels.strength} value={tone.strength} minimum={0} maximum={100}
              onValueChange={strength => updateTone(region, { strength })} />
            <ToneAmount label={labels.brightness} value={tone.brightness} minimum={80} maximum={120}
              onValueChange={brightness => updateTone(region, { brightness })} />

            <View style={styles.gradientRow}>
              <ToneAmount label={labels.position} value={appearance.position} minimum={0} maximum={100}
                onValueChange={position => updateGradient({ position })} style={styles.gradientAmount} />
              <ToneAmount label={labels.range} value={appearance.range} minimum={0} maximum={100}
                onValueChange={range => updateGradient({ range })} style={styles.gradientAmount} />
            </View>

            <Pressable accessibilityRole="button" onPress={reset} style={styles.reset}>
              <Text style={styles.resetText}>{labels.reset}</Text>
            </Pressable>
          </>}
        </ScrollView>
      </View>
    </View>
  );
}

function GlassFrameControls({ labels }) {
  const { frames, selected, setSelected, stored, updateTint, resetTint } = useGlassAppearance();
  const target = frames.find(frame => frame.id === selected) || frames.find(frame => frame.id !== "dock") || frames[0];
  const id = target?.id;
  const saved = id && stored[id];
  const tint = saved || initialGlassTint;
  const [choosing, setChoosing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [editingEnded, setEditingEnded] = useState(false);

  useEffect(() => {
    if (!id) return;
    setSelected(id);
    return () => setSelected(current => current === id ? null : current);
  }, [id, setSelected]);

  if (!target) return <Text style={styles.label}>{labels.noFrames}</Text>;
  const invalid = editingEnded && draft !== null && !parseToneColor(draft);

  function selectFrame(frame) {
    setSelected(frame.id);
    setDraft(null);
    setEditingEnded(false);
    setChoosing(false);
  }

  function editColor(value) {
    setDraft(value.toUpperCase());
    setEditingEnded(false);
    const color = parseToneColor(value);
    if (color) updateTint(id, { color });
  }

  function resetFrame() {
    resetTint(id);
    setDraft(null);
    setEditingEnded(false);
  }

  return (
    <>
      <Text style={styles.label}>{labels.frame}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={labels.frame} accessibilityValue={{ text: target.label }}
        accessibilityState={{ expanded: choosing }} onPress={() => setChoosing(open => !open)} style={styles.frameChooser}>
        <Text style={styles.frameName}>{target.label}</Text>
        <View aria-hidden style={[styles.chevron, choosing && styles.chevronUp]} />
      </Pressable>
      {choosing && <View style={styles.frameOptions}>
        {frames.map(frame => (
          <Pressable key={frame.id} accessibilityRole="button" accessibilityState={{ selected: id === frame.id }}
            onPress={() => selectFrame(frame)} style={[styles.frameOption, id === frame.id && styles.regionSelected]}>
            <Text style={styles.frameName}>{frame.label}</Text>
          </Pressable>
        ))}
      </View>}

      <View style={styles.presets}>
        {tonePresets.filter(preset => preset.id !== "silver").map(preset => (
          <Pressable key={preset.id} accessibilityRole="button" accessibilityState={{ selected: saved?.color === preset.color }}
            onPress={() => editColor(preset.color)} style={[styles.preset, saved?.color === preset.color && styles.presetSelected]}>
            <View style={[styles.swatch, { backgroundColor: preset.color }]} aria-hidden />
            <Text style={styles.presetLabel}>{labels[preset.id]}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.colorRow}>
        <Text style={styles.label}>{labels.frameColor}</Text>
        <TextInput accessibilityLabel={labels.frameColor} autoCapitalize="characters" autoCorrect={false}
          maxLength={7} value={draft ?? tint.color} onChangeText={editColor} onBlur={() => setEditingEnded(true)}
          style={[styles.field, invalid && styles.fieldInvalid]} />
      </View>
      {invalid && <Text accessibilityLiveRegion="polite" style={styles.error}>{labels.invalid}</Text>}
      <ToneAmount label={labels.frameIntensity} value={tint.intensity} minimum={0} maximum={100}
        onValueChange={intensity => updateTint(id, { intensity })} />
      <Pressable accessibilityRole="button" disabled={!saved} onPress={resetFrame} style={styles.reset}>
        <Text style={[styles.resetText, !saved && styles.disabledReset]}>{labels.frameReset}</Text>
      </Pressable>
    </>
  );
}

function ToneAmount({ label, value, minimum, maximum, onValueChange, style }) {
  return (
    <View style={style}>
      <View style={styles.amountHeader}>
        <Text style={[styles.label, styles.amountLabel]}>{label}</Text>
        <Text accessible={false} aria-hidden style={styles.amount}>{value}%</Text>
      </View>
      <BackgroundToneSlider label={label} minimum={minimum} maximum={maximum} value={value} onValueChange={onValueChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject, alignItems: "flex-end", zIndex: 5,
    paddingHorizontal: 14, paddingBottom: 12,
  },
  panel: {
    width: "100%", maxWidth: 326, borderRadius: theme.radius.card,
    shadowColor: theme.colors.brandDark, shadowOffset: { width: 0, height: 8 }, shadowOpacity: .2,
    shadowRadius: 14, elevation: 5,
  },
  contentTint: {
    position: "absolute", top: 1, right: 1, bottom: 1, left: 1, borderRadius: theme.radius.card - 1,
    backgroundColor: "rgba(238, 244, 247, .34)",
  },
  content: { paddingHorizontal: 14, paddingBottom: 8, gap: 8 },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 17, fontWeight: "700", color: theme.colors.inkStrong },
  close: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", marginRight: -8 },
  closeGlyph: { color: theme.colors.inkMuted, fontSize: 23, lineHeight: 27 },
  regions: {
    flexDirection: "row", padding: 3, gap: 2, borderRadius: 10, backgroundColor: "rgba(108, 135, 152, .15)",
  },
  region: { flex: 1, minHeight: 36, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", borderRadius: 7 },
  regionSelected: { backgroundColor: "rgba(248, 252, 253, .92)" },
  regionSwatch: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: "rgba(42, 60, 70, .38)" },
  regionLabel: { fontSize: 12, fontWeight: "600", color: theme.colors.inkMuted },
  regionLabelSelected: { color: theme.colors.inkStrong },
  presets: { flexDirection: "row", gap: 4 },
  preset: {
    flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 8,
    borderWidth: 1, borderColor: "rgba(67, 87, 99, .14)", backgroundColor: "rgba(244, 249, 251, .55)",
  },
  presetSelected: { borderColor: theme.colors.brand, backgroundColor: "rgba(237, 246, 251, .88)" },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: "rgba(42, 60, 70, .38)" },
  presetLabel: { color: theme.colors.ink, fontSize: 11, fontWeight: "600" },
  frameChooser: {
    minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: "rgba(67, 87, 99, .28)",
    backgroundColor: "rgba(247, 251, 252, .78)", flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    gap: 10, paddingHorizontal: 10, marginTop: -4,
  },
  frameName: { flexShrink: 1, color: theme.colors.ink, fontSize: 13, fontWeight: "600" },
  chevron: { width: 7, height: 7, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: theme.colors.inkMuted,
    transform: [{ rotate: "45deg" }], marginTop: -4 },
  chevronUp: { transform: [{ rotate: "225deg" }], marginTop: 4 },
  frameOptions: { borderRadius: 8, padding: 3, backgroundColor: "rgba(232, 241, 246, .9)" },
  frameOption: { minHeight: 44, justifyContent: "center", borderRadius: 5, paddingHorizontal: 8 },
  colorRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  label: { fontSize: 13, fontWeight: "600", color: theme.colors.ink },
  field: {
    minHeight: 40, width: 104, borderRadius: 8, borderWidth: 1, borderColor: "rgba(67, 87, 99, .28)",
    backgroundColor: "rgba(247, 251, 252, .78)", textAlign: "center", fontSize: 16, color: theme.colors.ink,
  },
  fieldInvalid: { borderColor: theme.colors.badgeOverdueBorder },
  error: { fontSize: 12, color: theme.colors.badgeOverdueText },
  amountHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 4 },
  amountLabel: { flexShrink: 1 },
  gradientRow: {
    flexDirection: "row", gap: 12, borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.dividerLight, paddingTop: 8,
  },
  gradientAmount: { flex: 1 },
  amount: { color: theme.colors.inkMuted, fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] },
  reset: { alignSelf: "flex-end", justifyContent: "center", minHeight: 44, paddingHorizontal: 4 },
  resetText: { fontSize: 13, fontWeight: "600", color: theme.colors.brand },
  disabledReset: { opacity: .55 },
  sun: { width: 19, height: 19, alignItems: "center", justifyContent: "center" },
  ray: { position: "absolute", width: 1.3, height: 18, borderRadius: 1, backgroundColor: theme.colors.ink },
  sunCenter: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.3, borderColor: theme.colors.ink, backgroundColor: "#F2F5F7" },
});
