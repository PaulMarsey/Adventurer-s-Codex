import { useRouter } from 'expo-router';
import { Fragment } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import { useIsDm, useTitleIndex } from '@/lib/hooks';
import { normalizeTitle, parseBody, parseInline, type Block, type Inline } from '@/lib/richtext';
import { Icon, T } from './ui';
import { color, font, radius, size } from './theme';

interface Props {
  text: string;
  /** Hide secret blocks even in DM mode (the table screen). */
  forPlayers?: boolean;
  /** Plain links that don't navigate (the table screen). */
  interactive?: boolean;
  style?: TextStyle;
}

function InlineRun({
  parts,
  interactive = true,
  baseStyle,
}: {
  parts: Inline[];
  interactive?: boolean;
  baseStyle?: TextStyle;
}) {
  const router = useRouter();
  const index = useTitleIndex();
  const isDm = useIsDm();

  return (
    <>
      {parts.map((p, i) => {
        if (p.kind === 'text') return <Fragment key={i}>{p.text}</Fragment>;
        if (p.kind === 'bold')
          return (
            <Text key={i} style={{ fontFamily: font.bold }}>
              {p.text}
            </Text>
          );
        if (p.kind === 'italic')
          return (
            <Text key={i} style={{ fontFamily: font.bodyItalic }}>
              {p.text}
            </Text>
          );

        const target = index.get(normalizeTitle(p.target));
        if (!interactive) {
          return (
            <Text key={i} style={[baseStyle, { fontFamily: font.medium }]}>
              {p.label}
            </Text>
          );
        }
        if (target) {
          return (
            <Text
              key={i}
              accessibilityRole="link"
              accessibilityHint={`Opens ${target.title}`}
              onPress={() => router.push(`/entity/${target.id}`)}
              style={styles.link}
            >
              {p.label}
            </Text>
          );
        }
        // Unresolved link: the DM can tap to create the article.
        return (
          <Text
            key={i}
            accessibilityRole={isDm ? 'link' : 'text'}
            accessibilityHint={isDm ? `Creates an article called ${p.target}` : undefined}
            onPress={
              isDm
                ? () => router.push({ pathname: '/edit/[id]', params: { id: 'new', title: p.target } })
                : undefined
            }
            style={styles.missingLink}
          >
            {p.label}
          </Text>
        );
      })}
    </>
  );
}

/** One line of text with [[links]], **bold** and *italic*. */
export function InlineText({
  text,
  style,
  interactive = true,
  numberOfLines,
}: {
  text: string;
  style?: TextStyle;
  interactive?: boolean;
  numberOfLines?: number;
}) {
  return (
    <T style={style} numberOfLines={numberOfLines}>
      <InlineRun parts={parseInline(text)} interactive={interactive} baseStyle={style} />
    </T>
  );
}

function Blocks({ blocks, showSecrets, interactive }: { blocks: Block[]; showSecrets: boolean; interactive: boolean }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'heading':
            return (
              <T key={i} v={b.level === 1 ? 'heading' : 'body'} bold={b.level === 2} style={styles.heading} accessibilityRole="header">
                <InlineRun parts={b.inline} interactive={interactive} />
              </T>
            );
          case 'bullet':
            return (
              <View key={i} style={styles.bullet}>
                <Text style={styles.bulletMark}>•</Text>
                <T style={{ flex: 1 }}>
                  <InlineRun parts={b.inline} interactive={interactive} />
                </T>
              </View>
            );
          case 'para':
            return (
              <T key={i} style={styles.para}>
                <InlineRun parts={b.inline} interactive={interactive} />
              </T>
            );
          case 'secret':
            if (!showSecrets) return null;
            return (
              <View key={i} style={styles.secret} accessibilityLabel="Secret, DM only">
                <View style={styles.secretLabel}>
                  <Icon name="seal" size={15} tint={color.waxText} />
                  <T v="caption" tint={color.waxText}>
                    Secret
                  </T>
                </View>
                <Blocks blocks={b.blocks} showSecrets={showSecrets} interactive={interactive} />
              </View>
            );
        }
      })}
    </>
  );
}

/** Renders an article body. Secret blocks only show for the DM. */
export function RichText({ text, forPlayers, interactive = true }: Props) {
  const isDm = useIsDm();
  const blocks = parseBody(text);
  return (
    <View style={{ gap: 2 }}>
      <Blocks blocks={blocks} showSecrets={isDm && !forPlayers} interactive={interactive} />
    </View>
  );
}

const styles = StyleSheet.create({
  link: {
    color: color.verdigris,
    textDecorationLine: 'underline',
    textDecorationColor: color.verdigris,
  },
  missingLink: {
    color: color.ash,
    textDecorationLine: 'underline',
    textDecorationStyle: 'dashed',
  },
  heading: { marginTop: 14, marginBottom: 4 },
  para: { marginBottom: 10 },
  bullet: { flexDirection: 'row', gap: 8, marginBottom: 6, paddingLeft: 4 },
  bulletMark: { color: color.verdigris, fontSize: size.body, lineHeight: size.body * 1.45 },
  secret: {
    borderLeftWidth: 3,
    borderLeftColor: color.wax,
    backgroundColor: color.waxDeep,
    borderRadius: radius.s,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginVertical: 8,
  },
  secretLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
});
