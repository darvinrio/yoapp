// Archivo Variable (wght + wdth axes: the title uses font-stretch condensed).
// Self-hosted via Fontsource; this entrypoint only loads on soccer-depth
// routes, so no other page fetches the font (spec 011 T5).
import "@fontsource-variable/archivo/standard.css";
import { createPinia } from "pinia";
import type { App } from "vue";

export default function entry(app: App) {
  app.use(createPinia());
}
