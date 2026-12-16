import { execSync } from 'node:child_process';

const env = {
  ...process.env,
  SITE_ENV: 'production',
  SITE_URL: 'https://elixir-iib-training.github.io',
  SITE_BASE_PATH: '/site',
};

console.log('Running production-mode verification build (SITE_ENV=production)...');
execSync('npx astro build', { stdio: 'inherit', env });
execSync('node scripts/validate-site.mjs', { stdio: 'inherit', env });
