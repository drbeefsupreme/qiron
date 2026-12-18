const paths = {
  pen: "M16 4l4 4M4 20l4-1L21 6l-4-4L4 15z",
  plug: "M15 3l-3 3m9 3-3 3M9 4l11 11M10 5l-5 5a5 5 0 0 0 0 7l2 2a5 5 0 0 0 7 0l5-5M6 18l-4 4",
  gear: "M10 2h4l.7 2.5 2 .9L19 4l3 4-2 2v4l2 2-3 4-2.3-1.4-2 .9L14 22h-4l-.7-2.5-2-.9L5 20l-3-4 2-2v-4L2 8l3-4 2.3 1.4 2-.9zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  close: "M6 6l12 12M6 18 18 6",
  sync: "M2 10v4m5-8v12m5-15v18m5-15v12m5-8v4",
  down: "M6 9l6 6 6-6",
  mirror: "M12 2v3m0 5v4m0 5v3M8 5 2 17h6zm8 0 6 12h-6z",
  expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  prev: "M5 5v14M19 5 8 12l11 7z",
  next: "M19 5v14M5 5l11 7-11 7z",
  mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3",
  stop: "M6 6h12v12H6z",
  rewind: "M11 5 2 12l9 7zM22 5l-9 7 9 7z",
  play: "M6 4l13 8-13 8z",
  pause: "M8 5v14M16 5v14",
  display: "M3 4h18v13H3zM8 21h8m-4 0v-4",
  again: "M3 11a9 9 0 1 1 2.5 7M3 4v7h7",
  keys: "M2 5h20v14H2zM6 9h.4m3.6 0h.4m3.6 0h.4m3.6 0h.4M6 12h.4m3.6 0h.4m3.6 0h.4m3.6 0h.4M8 15h8",
  link: "M9 15l6-6M7 12l-3 3a4 4 0 0 0 6 6l3-3M17 12l3-3a4 4 0 0 0-6-6l-3 3",
};
export function icon(id) {
  const i = document.createElement("i");
  i.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[id] + '"/></svg>';
  return i;
}
for (const el of document.querySelectorAll("[data-icon]")) el.replaceWith(icon(el.dataset.icon));
