import agonda from "./coast/agonda-beach.jpg";
import baga from "./coast/baga-beach.webp";
import benaulim from "./coast/benaulim-beach.webp";
import calangute from "./coast/calangute-beach.webp";
import chapora from "./coast/chapora-fort.webp";
import fontainhas from "./coast/fontainhas.webp";

// The seed uses Explore URLs even when Command is deployed on its own.
// Keep the original URLs for ranking and use local assets only for rendering.
const photos = new Map([
  ["/images/explore/agonda-beach.jpg", agonda.src],
  ["/images/explore/baga-beach.jpg", baga.src],
  ["/images/explore/benaulim-beach.jpg", benaulim.src],
  ["/images/explore/calangute-beach.jpg", calangute.src],
  ["/images/explore/chapora-fort.jpg", chapora.src],
  ["/images/explore/fontainhas.jpg", fontainhas.src],
]);

export function commandPhoto(url: string) {
  return photos.get(url) ?? url;
}
