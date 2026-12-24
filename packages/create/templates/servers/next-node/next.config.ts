import type { NextConfig } from 'next';

const config: NextConfig = {
  // The packages of WebKrnl. A local checkout (npm init @webkrnl --local) links their TypeScript sources.
  transpilePackages: ['@webkrnl/core', '@webkrnl/next', '@webkrnl/server-core'],
};

export default config;
