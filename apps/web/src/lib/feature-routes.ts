import type { Component } from "solid-js";
export interface FeatureRoute {
  path: string;
  component: Component;
}
export const features = Object.values(
  import.meta.glob<{ default: FeatureRoute }>("../features/*/route.tsx", { eager: true }),
).map((module) => module.default);
