import { rasterizer } from "./raster.js";
const render = rasterizer();
self.onmessage = ({ data }) => {
  const frame = render(data);
  self.postMessage(frame, [frame.pixels.buffer]);
};
