import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const SITE_ENV = process.env.SITE_ENV || 'staging';
const SITE_URL =
  process.env.SITE_URL ||
  (SITE_ENV === 'production'
    ? 'https://elixir-iib-training.github.io'
    : 'https://gm12490.github.io');
const BASE_PATH = process.env.SITE_BASE_PATH || '/site';

const HIDDEN_PATHS = new Set([
  `${BASE_PATH}/events`,
  `${BASE_PATH}/trainers`,
  `${BASE_PATH}/collaborators`,
  `${BASE_PATH}/news`,
  `${BASE_PATH}/contributors`,
  `${BASE_PATH}/404`,
  `${BASE_PATH}/2022-09-27-R%20for%20Reproducible%20Scientific%20Analysis`,
  `${BASE_PATH}/2024-07-0-Train-the-Trainer%20Marseille`,
  `${BASE_PATH}/2022-09-27-R for Reproducible Scientific Analysis`,
  `${BASE_PATH}/2024-07-0-Train-the-Trainer Marseille`,
]);

export default defineConfig({
  site: SITE_URL,
  base: BASE_PATH,
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'file',
    assets: '_astro',
  },
  markdown: {
    shikiConfig: {
      theme: 'github-dark',
    },
  },
  integrations: [
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\.html$/, '').replace(/\/$/, '');
        return !HIDDEN_PATHS.has(pathname);
      },
      serialize: (item) => {
        if (item.url.endsWith('/index.html')) {
          item.url = item.url.slice(0, -'index.html'.length);
        } else if (item.url.endsWith('.html')) {
          item.url = item.url.slice(0, -'.html'.length);
        }
        return item;
      },
    }),
  ],
});
