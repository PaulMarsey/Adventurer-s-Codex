import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps, ComponentRef, ReactNode, Ref } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Starfield } from './Ambient';
import { color, font, gutter, radius, size } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size: s = 20, tint = color.ash }: { name: string; size?: number; tint?: string }) {
  return <MaterialCommunityIcons name={name as IconName} size={s} color={tint} />;
}

type Variant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'caption';

const variantStyle: Record<Variant, TextStyle> = {
  display: { fontFamily: font.display, fontSize: size.display, lineHeight: size.display * 1.1, color: color.bone },
  title: { fontFamily: font.display, fontSize: size.title, lineHeight: size.title * 1.15, color: color.bone },
  heading: { fontFamily: font.display, fontSize: size.heading, lineHeight: size.heading * 1.25, color: color.bone },
  body: { fontFamily: font.body, fontSize: size.body, lineHeight: size.body * 1.45, color: color.bone },
  small: { fontFamily: font.body, fontSize: size.small, lineHeight: size.small * 1.4, color: color.bone },
  caption: { fontFamily: font.body, fontSize: size.caption, lineHeight: size.caption * 1.35, color: color.ash },
};

export function T({
  v = 'body',
  muted,
  italic,
  bold,
  tint,
  style,
  ...rest
}: TextProps & { v?: Variant; muted?: boolean; italic?: boolean; bold?: boolean; tint?: string }) {
  return (
    <Text
      {...rest}
      style={[
        variantStyle[v],
        muted && { color: color.ash },
        italic && { fontFamily: v === 'title' || v === 'display' ? font.displayItalic : font.bodyItalic },
        bold && { fontFamily: font.bold },
        tint ? { color: tint } : null,
        style,
      ]}
    />
  );
}

export function Screen({
  children,
  scroll = true,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  if (!scroll) {
    return (
      <View style={styles.screen}>
        <Starfield />
        <View style={[styles.fill, styles.screenPad, style]}>{children}</View>
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      <Starfield />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.screenPad, styles.scrollEnd, style]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.readable}>{children}</View>
      </ScrollView>
    </View>
  );
}

type ButtonVariant = 'primary' | 'quiet' | 'danger' | 'outline';

export function Button({
  label,
  onPress,
  icon,
  variant = 'quiet',
  disabled,
  style,
  compact,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  icon?: string;
  variant?: ButtonVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  accessibilityLabel?: string;
}) {
  const fg =
    variant === 'primary' ? color.ink : variant === 'danger' ? color.waxText : color.verdigris;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        variant === 'primary' && { backgroundColor: color.verdigris },
        variant === 'outline' && { borderWidth: 1, borderColor: color.rule },
        variant === 'danger' && { borderWidth: 1, borderColor: color.wax },
        pressed && { opacity: 0.7 },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={compact ? 16 : 18} tint={fg} /> : null}
      <Text style={[styles.buttonLabel, compact && { fontSize: size.small }, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  tint = color.ash,
  size: s = 22,
  style,
}: {
  icon: string;
  onPress: () => void;
  label: string;
  tint?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && { opacity: 0.6 },
        style,
      ]}
    >
      <Icon name={icon} size={s} tint={tint} />
    </Pressable>
  );
}

export function Input({ style, multiline, ref, ...rest }: TextInputProps & { ref?: Ref<ComponentRef<typeof TextInput>> }) {
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={color.dim}
      selectionColor={color.verdigris}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      style={[styles.input, multiline && styles.inputMulti, style]}
      {...rest}
    />
  );
}

export function Field({ label, hint, ...rest }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={styles.field}>
      <T v="caption" style={styles.fieldLabel}>
        {label}
      </T>
      <Input accessibilityLabel={label} {...rest} />
      {hint ? <T v="caption">{hint}</T> : null}
    </View>
  );
}

export function SectionHeader({
  title,
  number,
  action,
  style,
}: {
  title: string;
  number?: number;
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionHeader, style]}>
      {number !== undefined ? (
        <Text style={styles.stepNumber} accessibilityLabel={`Step ${number}`}>
          {number}
        </Text>
      ) : null}
      <T v="heading" style={{ flex: 1 }} accessibilityRole="header">
        {title}
      </T>
      {action}
    </View>
  );
}

export function Row({
  title,
  subtitle,
  icon,
  iconTint,
  right,
  onPress,
  onLongPress,
  left,
  last,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  iconTint?: string;
  right?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  left?: ReactNode;
  last?: boolean;
}) {
  const content = (
    <>
      {left ?? (icon ? <View style={styles.rowIcon}><Icon name={icon} tint={iconTint ?? color.ash} /></View> : null)}
      <View style={{ flex: 1, gap: 2 }}>
        <T numberOfLines={1}>{title}</T>
        {subtitle ? (
          <T v="caption" numberOfLines={2}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" tint={color.dim} /> : null)}
    </>
  );
  if (!onPress) return <View style={[styles.row, last && styles.rowLast]}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.row,
        last && styles.rowLast,
        pressed && { backgroundColor: color.vellum },
      ]}
    >
      {content}
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
  icon,
  tone = 'verdigris',
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: string;
  tone?: 'verdigris' | 'wax';
}) {
  const tint = tone === 'wax' ? color.waxText : color.verdigris;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!active }}
      disabled={!onPress}
      onPress={onPress}
      style={() => [
        styles.chip,
        active && { borderColor: tint, backgroundColor: tone === 'wax' ? color.waxDeep : color.verdigrisDeep },
      ]}
    >
      {icon ? <Icon name={icon} size={15} tint={active ? tint : color.ash} /> : null}
      <Text style={[styles.chipLabel, active && { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <T muted>{text}</T>
      {action}
    </View>
  );
}

export function HpBar({ hp, maxHp }: { hp: number; maxHp: number }) {
  const pct = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  const fill = pct <= 0 ? color.wax : pct < 0.35 ? color.hpLow : color.hp;
  return (
    <View
      style={styles.hpTrack}
      accessibilityRole="progressbar"
      accessibilityLabel={`${hp} of ${maxHp} hit points`}
      accessibilityValue={{ min: 0, max: maxHp, now: hp }}
    >
      <View style={[styles.hpFill, { width: `${pct * 100}%`, backgroundColor: fill }]} />
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ink },
  fill: { flex: 1, backgroundColor: 'transparent' },
  screenPad: { padding: gutter },
  scrollEnd: { paddingBottom: 64 },
  readable: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 4 },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.s,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonCompact: { minHeight: 36, paddingHorizontal: 10 },
  buttonLabel: { fontFamily: font.medium, fontSize: size.body },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.s },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: color.rule,
    borderRadius: radius.s,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: color.bone,
    fontFamily: font.body,
    fontSize: size.body,
    backgroundColor: color.vellum,
  },
  inputMulti: { minHeight: 120, lineHeight: size.body * 1.4 },
  field: { gap: 6, marginBottom: 14 },
  fieldLabel: { color: color.ash },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 28, marginBottom: 8 },
  stepNumber: {
    fontFamily: font.displayBold,
    fontSize: size.heading,
    color: color.verdigris,
    minWidth: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.rule,
  },
  rowLast: { borderBottomWidth: 0 },
  rowIcon: { width: 28, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: color.rule,
  },
  chipLabel: { fontFamily: font.medium, fontSize: size.small, color: color.ash },
  empty: { paddingVertical: 24, gap: 12, alignItems: 'flex-start' },
  hpTrack: { height: 6, borderRadius: 3, backgroundColor: color.vellumHi, overflow: 'hidden' },
  hpFill: { height: '100%', borderRadius: 3 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: color.rule, marginVertical: 12 },
});
