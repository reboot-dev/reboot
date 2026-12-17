export default {
  // See `recordings.vitest.config.mjs` for why symlinks are kept.
  resolve: { preserveSymlinks: true },
  server: { fs: { strict: false } },
  test: {
    globals: true,
    environment: "jsdom",
    include: ["**/appearance.test.js"],
  },
};
