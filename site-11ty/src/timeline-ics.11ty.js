// pattern: functional core
// The calendar feed of key upcoming timeline rows, built in src/_includes/archive/timeline.js
export const data = { permalink: "/timeline.ics" };
export const render = ({ archive }) => archive.ics;
