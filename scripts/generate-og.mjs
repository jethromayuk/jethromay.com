// Writes a 1200x630 share image per article, plus a default card, to
// public/og/. Runs before `astro build`; the output is git-ignored.
// satori turns a node tree into SVG, resvg turns the SVG into PNG. Inter is
// bundled from @fontsource because the build machine's fonts are unknown.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'

const require = createRequire(import.meta.url)
const font = (weight) =>
  readFileSync(
    require.resolve(
      `@fontsource/inter/files/inter-latin-${weight}-normal.woff`,
    ),
  )
const fonts = [
  { name: 'Inter', data: font(400), weight: 400, style: 'normal' },
  { name: 'Inter', data: font(700), weight: 700, style: 'normal' },
]

// Tokens from the @theme block in src/styles/tailwind.css.
const PANEL = '#12403c'
const PANEL_INK = '#ecf1ee'
const PANEL_MUTED = '#9db8b2'
const AMBER = '#e3a857'

const WIDTH = 1200
const HEIGHT = 630
const PAD = 80
const TITLE_BOX = { width: WIDTH - PAD * 2, height: 320 }
const LINE_HEIGHT = 1.1
const CHAR_WIDTH = 0.6 // em; a deliberately generous average for bold Inter

const ARTICLES_DIR = './src/content/articles'
const OUT_DIR = './public/og'

/** Greedy word wrap using the average glyph width. */
const wrap = (text, size) => {
  const maxChars = Math.floor(TITLE_BOX.width / (size * CHAR_WIDTH))
  const lines = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (next.length > maxChars && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return { lines, longest: Math.max(...lines.map((l) => l.length)), maxChars }
}

/** The largest size at which the wrapped title fits the title box. */
const fitSize = (text, max = 88, min = 36) => {
  for (let size = max; size > min; size -= 2) {
    const { lines, longest, maxChars } = wrap(text, size)
    if (
      lines.length * size * LINE_HEIGHT <= TITLE_BOX.height &&
      longest <= maxChars
    )
      return size
  }
  return min
}

const el = (style, children) => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
})

const card = ({ label, title, sub }) => {
  const size = fitSize(title)
  return el({ width: WIDTH, height: HEIGHT, backgroundColor: PANEL }, [
    el(
      {
        flexDirection: 'column',
        justifyContent: 'space-between',
        // satori sizes content-box, so take the padding off the frame.
        width: WIDTH - PAD * 2,
        height: HEIGHT - PAD * 2,
        margin: PAD,
        color: PANEL_INK,
        fontFamily: 'Inter',
      },
      [
        el(
          {
            flexDirection: 'column',
            flexGrow: 1,
            gap: 28,
          },
          [
            label
              ? el(
                  {
                    color: AMBER,
                    fontSize: 26,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                  },
                  label,
                )
              : null,
            el(
              {
                flexDirection: 'column',
                fontSize: size,
                fontWeight: 700,
                lineHeight: LINE_HEIGHT,
                letterSpacing: '-0.03em',
                maxWidth: TITLE_BOX.width,
              },
              title,
            ),
            sub
              ? el({ fontSize: 40, fontWeight: 400, color: PANEL_MUTED }, sub)
              : null,
          ].filter(Boolean),
        ),
        el(
          { flexShrink: 0, fontSize: 28, fontWeight: 400, color: PANEL_MUTED },
          'Jethro May · jethromay.com',
        ),
      ],
    ),
  ])
}

const render = async (spec, file) => {
  const svg = await satori(card(spec), { width: WIDTH, height: HEIGHT, fonts })
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } })
    .render()
    .asPng()
  writeFileSync(`${OUT_DIR}/${file}`, png)
  console.log(`og: ${file} (${Math.round(png.length / 1024)} KB)`)
}

// Same formatting as src/lib/formatDate.ts.
const formatDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

/** Reads one scalar frontmatter field, unquoting it. */
const field = (source, name) => {
  const raw = source.match(new RegExp(`^${name}:\\s*(.+)$`, 'm'))?.[1].trim()
  return raw?.replace(/^(['"])(.*)\1$/, '$2').replace(/''/g, "'")
}

mkdirSync(OUT_DIR, { recursive: true })

await render(
  { title: 'Jethro May', sub: 'Head of Development at FINN Partners' },
  'default.png',
)

for (const file of readdirSync(ARTICLES_DIR).filter((f) =>
  f.endsWith('.mdx'),
)) {
  const source = readFileSync(`${ARTICLES_DIR}/${file}`, 'utf8')
  const title = field(source, 'title')
  const date = field(source, 'date')
  if (!title || !date) throw new Error(`og: no title or date in ${file}`)
  await render(
    { label: formatDate(date), title },
    file.replace(/\.mdx$/, '.png'),
  )
}
