import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  // Reload by hand with `npm run dev`; WXT opens its own browser profile otherwise.
  webExt: { disabled: true },
  manifest: ({ command }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // No host permissions: the extension reads a page only after a click on its icon.
    permissions: ['activeTab', 'scripting', 'storage'],
    // No network at all from the extension's own pages (the dev server needs it to reload).
    ...(command === 'build' && {
      content_security_policy: {
        extension_pages: "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'",
      },
    }),
  }),
});
