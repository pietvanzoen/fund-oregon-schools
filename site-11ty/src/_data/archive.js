// pattern: imperative shell
// Builds every page of the site from analysis/ and sources/, the same files the Python tools read.
// Output: { pages: [{url, title, html, cards}], home }. Templates only wrap it in the layout.

import { build } from "../_includes/archive/build.js";
import { load } from "../_includes/archive/load.js";

export default build(load());
