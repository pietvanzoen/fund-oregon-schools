// pattern: functional core
// The site's and the repo's addresses and the tagline, shared by the build.

export const SITE = "https://oregonedtrail.org";
export const CONTACT = "hello@oregonedtrail.org";
export const TAGLINE = "Following the money behind Oregon's schools";

export const REPO = "https://github.com/pietvanzoen/oregon-ed-trail";
export const BLOB = `${REPO}/blob/main/`;
// Open research is the issues labelled `research` (retired Questions page: adr/20261214-2307-mechanisms-proposals-bills-replace-decisions.md)
export const RESEARCH_ISSUES = `${REPO}/issues?q=is%3Aissue+is%3Aopen+label%3Aresearch`;

// Marks a page search engines skip (layout.js writes it; the build's meta check skips such pages)
export const NOINDEX = '<meta name="robots" content="noindex">';
