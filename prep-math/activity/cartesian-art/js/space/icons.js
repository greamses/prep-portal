/* The icons of the 3D viewer itself, for every page it stands on (editor.js, stage.js). */
const BLUE = "var(--accent-secondary)", RED = "var(--accent-danger)", GOLD = "var(--accent-primary)", GREEN = "var(--accent-success)";
const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
export const VIEW = {
  door: svg(`<path d="M4 2h13v20H4z" fill="${BLUE}"/><path d="M7 5h7v17H7z" fill="#fff"/><path d="M22 11.800h-7V8.600L9.800 13l5.200 4.400v-3.200h7z" fill="${RED}"/>`),
  cut: svg(`<path d="M10.500 2.200a10 10 0 0 0 0 19.600z" fill="${BLUE}"/><path d="M13.500 2.200a10 10 0 0 1 0 19.600z" fill="#ffd9cf"/><path d="M13.500 5.200a7 7 0 0 1 0 13.600z" fill="${RED}"/><path d="M13.500 9a3.200 3.200 0 0 1 0 6z" fill="#fff"/>`),
  home: svg(`<path d="M12 3 21.5 11.500H18.500V20.500H5.500V11.500H2.500z" fill="${BLUE}"/><rect x="10" y="14" width="4" height="6.5" fill="#fff"/>`),
  tag: svg(`<path d="M3 4h9.500L21.5 13 13 21.5 3 11.5z" fill="${GOLD}"/><circle cx="7.5" cy="8.5" r="1.9" fill="${RED}"/>`),
  play: svg(`<path d="M7 4.4 19.6 12 7 19.6z" fill="${GREEN}"/>`),
  pause: svg(`<rect x="6" y="4.4" width="4.2" height="15.2" fill="${BLUE}"/><rect x="13.8" y="4.4" width="4.2" height="15.2" fill="${BLUE}"/>`),
};
