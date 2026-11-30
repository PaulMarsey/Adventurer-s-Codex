import { useRouter } from 'expo-router';
import { Fragment } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { useIsDm, useTitleIndex } from '@/lib/hooks';
import { normalizeTitle, parseBody, parseInline, type Block, type Inline } from '@/lib/richtext';
import { useStore } from '@/lib/store';
import { Icon, T } from './ui';
import { color, font, radius, size } from './theme';

interface Props {
  text: string;
  /** Hide secret blocks even in DM mode (the table screen). */
  forPlayers?: boolean;
  /** Plain links that don't navigate (the table screen). */
  interactive?: boolean;
  /** Title used when a read-aloud box is sent to the table screen. */
  title?: string;
  /** Larger type for the table screen. */
  large?: boolean;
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
        if (p.kind === 'url') {
          if (!interactive) return <Fragment key={i}>{p.label}</Fragment>;
          return (
            <Text key={i} accessibilityRole="link" onPress={() => void Linking.openURL(p.url)} style={styles.link}>
              {p.label}
            </Text>
          );
        }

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

function ReadAloud({
  block,
  interactive,
  title,
  large,
}: {
  block: Extract<Block, { kind: 'quote' }>;
  interactive: boolean;
  title?: string;
  large?: boolean;
}) {
  const router = useRouter();
  const isDm = useIsDm();
  const showTextOnTable = useStore((s) => s.showTextOnTable);
  const textStyle = large ? styles.quoteTextLarge : styles.quoteText;
  return (
    <View style={[styles.quote, large && styles.quoteLarge]} accessibilityLabel="Read-aloud text">
      {block.paragraphs.map((p, i) => (
        <T key={i} style={[textStyle, i > 0 && { marginTop: 8 }]}>
          <InlineRun parts={p} interactive={interactive} />
        </T>
      ))}
      {isDm && interactive ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Show this read-aloud text on the table screen"
          hitSlop={8}
          onPress={() => {
            showTextOnTable(title ?? '', block.text);
            router.push('/table');
          }}
          style={styles.quoteAction}
        >
          <Icon name="television" size={15} tint={color.verdigris} />
          <T v="caption" tint={color.verdigris}>
            Show on table
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

function TableBlock({ block, interactive }: { block: Extract<Block, { kind: 'table' }>; interactive: boolean }) {
  const cols = block.header.length;
  const width = cols <= 2 ? 200 : cols === 3 ? 170 : 150;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator style={styles.tableScroll} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={styles.table}>
        <View style={[styles.tr, styles.th]}>
          {block.header.map((c, i) => (
            <T key={i} v="small" bold style={[styles.td, { width }]}>
              <InlineRun parts={c} interactive={interactive} />
            </T>
          ))}
        </View>
        {block.rows.map((row, r) => (
          <View key={r} style={[styles.tr, r === block.rows.length - 1 && { borderBottomWidth: 0 }]}>
            {row.map((c, i) => (
              <T key={i} v="small" style={[styles.td, { width }]}>
                <InlineRun parts={c} interactive={interactive} />
              </T>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function Blocks({
  blocks,
  showSecrets,
  interactive,
  title,
  large,
}: {
  blocks: Block[];
  showSecrets: boolean;
  interactive: boolean;
  title?: string;
  large?: boolean;
}) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'heading':
            return (
              <T
                key={i}
                v={b.level === 1 ? 'heading' : 'body'}
                bold={b.level >= 2}
                tint={b.level === 3 ? color.ash : undefined}
                style={styles.heading}
                accessibilityRole="header"
              >
                <InlineRun parts={b.inline} interactive={interactive} />
              </T>
            );
          case 'bullet':
          case 'numbered':
            return (
              <View key={i} style={styles.bullet}>
                <Text style={[styles.bulletMark, b.kind === 'numbered' && styles.numberMark]}>
                  {b.kind === 'numbered' ? `${b.n}.` : '•'}
                </Text>
                <T style={{ flex: 1 }}>
                  <InlineRun parts={b.inline} interactive={interactive} />
                </T>
              </View>
            );
          case 'para':
            return (
              <T key={i} style={[styles.para, large && styles.paraLarge]}>
                <InlineRun parts={b.inline} interactive={interactive} />
              </T>
            );
          case 'quote':
            return <ReadAloud key={i} block={b} interactive={interactive} title={title} large={large} />;
          case 'table':
            return <TableBlock key={i} block={b} interactive={interactive} />;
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
                <Blocks blocks={b.blocks} showSecrets={showSecrets} interactive={interactive} title={title} />
              </View>
            );
        }
      })}
    </>
  );
}

/** Renders an article body. Secret blocks only show for the DM. */
export function RichText({ text, forPlayers, interactive = true, title, large }: Props) {
  const isDm = useIsDm();
  const blocks = parseBody(text);
  return (
    <View style={{ gap: 2 }}>
      <Blocks blocks={blocks} showSecrets={isDm && !forPlayers} interactive={interactive} title={title} large={large} />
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
  paraLarge: { fontFamily: font.displayItalic, fontSize: 28, lineHeight: 40, textAlign: 'center' },
  bullet: { flexDirection: 'row', gap: 8, marginBottom: 6, paddingLeft: 4 },
  bulletMark: { color: color.verdigris, fontSize: size.body, lineHeight: size.body * 1.45 },
  numberMark: { fontFamily: font.medium, minWidth: 20 },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: color.verdigris,
    backgroundColor: color.vellum,
    borderRadius: radius.s,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginVertical: 8,
  },
  quoteLarge: { backgroundColor: 'transparent', borderLeftWidth: 0, paddingHorizontal: 0 },
  quoteText: { fontFamily: font.displayItalic, fontSize: size.body + 1, lineHeight: (size.body + 1) * 1.45 },
  quoteTextLarge: { fontFamily: font.displayItalic, fontSize: 28, lineHeight: 40, textAlign: 'center' },
  quoteAction: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 10, minHeight: 28 },
  tableScroll: { marginVertical: 8 },
  table: { borderWidth: 1, borderColor: color.rule, borderRadius: radius.s, overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.rule },
  th: { backgroundColor: color.vellum },
  td: { paddingHorizontal: 10, paddingVertical: 8 },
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
