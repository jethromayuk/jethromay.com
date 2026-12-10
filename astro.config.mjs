// @ts-check
import { defineConfig } from 'astro/config'
import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import rehypePrism from '@mapbox/rehype-prism'
import remarkGfm from 'remark-gfm'
import cloudflare from '@astrojs/cloudflare'
import { readdirSync, readFileSync } from 'node:fs'

const SITE = process.env.PUBLIC_SITE_URL || 'https://jethromay.com'

// Last-modified dates for the sitemap, read from each article's frontmatter
// (`updated`, else `date`). Pages that list articles take the newest of them.
// Other pages get no date: an invented one is worse than none.
const ARTICLES_DIR = './src/content/articles'
const articleDates = Object.fromEntries(
  readdirSync(ARTICLES_DIR)
    .filter((file) => file.endsWith('.mdx'))
    .map((file) => {
      const source = readFileSync(`${ARTICLES_DIR}/${file}`, 'utf8')
      /** @param {string} name */
      const field = (name) =>
        source.match(new RegExp(`^${name}:\\s*['"]?([\\d-]+)`, 'm'))?.[1]
      return [file.replace(/\.mdx$/, ''), field('updated') || field('date')]
    }),
)
const newestArticleDate = Object.values(articleDates).sort().at(-1)

/** @param {string} url */
const lastmodFor = (url) => {
  const path = new URL(url).pathname.replace(/\/$/, '')
  if (path === '' || path === '/articles') return newestArticleDate
  return articleDates[path.replace('/articles/', '')]
}

/**
 * Makes every code block a named, focusable region. A `pre` that scrolls
 * sideways cannot be reached from the keyboard in WebKit otherwise. Regions
 * are landmarks and must be told apart, so a page with several blocks numbers
 * them ("Code example 2 of 3").
 * @returns {(tree: import('hast').Root) => void}
 */
const rehypeFocusableCode = () => {
  /**
   * @param {import('hast').Root | import('hast').RootContent} node
   * @param {import('hast').Element[]} found
   */
  const collect = (node, found) => {
    if (node.type === 'element' && node.tagName === 'pre') found.push(node)
    if ('children' in node) node.children.forEach((c) => collect(c, found))
  }
  return (tree) => {
    /** @type {import('hast').Element[]} */
    const blocks = []
    collect(tree, blocks)
    blocks.forEach((node, i) => {
      node.properties = {
        ...node.properties,
        tabIndex: 0,
        role: 'region',
        ariaLabel:
          blocks.length > 1
            ? `Code example ${i + 1} of ${blocks.length}`
            : 'Code example',
      }
    })
  }
}

export default defineConfig({
  site: SITE,
  output: 'static',
  // Must match `html_handling` in wrangler.jsonc, which serves /about and
  // redirects /about/ to it. The sitemap takes its URL form from this.
  trailingSlash: 'never',
  // 'compile' optimises images with Sharp at build time. The adapter default
  // ('cloudflare-binding') would defer every transform to a runtime Images
  // binding this Worker does not have.
  adapter: cloudflare({ imageService: 'compile' }),
  integrations: [
    mdx({
      remarkPlugins: [remarkGfm],
      rehypePlugins: [rehypePrism, rehypeFocusableCode],
    }),
    sitemap({
      filter: (page) => !page.includes('/rss.xml') && !page.includes('/llms.txt'),
      serialize: (item) => {
        const lastmod = lastmodFor(item.url)
        return lastmod ? { ...item, lastmod } : item
      },
    }),
  ],
  // One small stylesheet for the whole site: inlining it saves the only
  // render-blocking request on every page.
  build: {
    inlineStylesheets: 'always',
  },
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    syntaxHighlight: false,
  },
})
