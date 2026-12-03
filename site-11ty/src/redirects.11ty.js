// Topics moved from /<slug>/ to /topics/<slug>/; GitHub Pages has no server redirects, so the old URLs are static stubs
// shortcut: stubs come from the current topic files, so a renamed or deleted topic loses its stub; keep a list of old slugs if a topic is ever renamed
// shortcut: PREVIEW builds don't rewrite the refresh/script targets, so stubs don't redirect in previews; fine since previews link to the new URLs

export const data = {
  pagination: { data: "archive.topicSlugs", size: 1, alias: "slug" },
  permalink: (d) => `/${d.slug}/index.html`,
  eleventyExcludeFromCollections: true,
};

export function render({ slug }) {
  const to = `/topics/${slug}/`;
  // the script keeps #section anchors, which meta refresh drops
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Moved to ${to}</title><meta name="robots" content="noindex"><link rel="canonical" href="https://oregonedtrail.org${to}"><meta http-equiv="refresh" content="0; url=${to}"><script>location.replace("${to}" + location.hash)</script></head><body><p>This page moved to <a href="${to}">${to}</a>.</p></body></html>`;
}
