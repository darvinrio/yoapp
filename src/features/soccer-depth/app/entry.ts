import { createPinia } from "pinia";
import type { App } from "vue";

export default function entry(app: App) {
  app.use(createPinia());
}
