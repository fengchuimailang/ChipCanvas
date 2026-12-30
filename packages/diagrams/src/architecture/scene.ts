import type { ChipComponent, Point } from "@chipcanvas/core";
import type { SceneObject } from "@chipcanvas/primitives";

export type BlockObject = SceneObject<ChipComponent> & { position: Point };
/** Keep the layout position reference stable for memoized components during sibling drags. */
export function blockScene(
  components: ChipComponent[],
  positions: Record<string, Point>,
  fallback: Record<string, Point>,
): BlockObject[] {
  return components.map((component) => {
    const position = positions[component.id] ?? fallback[component.id];
    return {
      id: component.id,
      target: component,
      position,
      bounds: {
        ...position,
        width: component.width ?? 190,
        height: component.height ?? 92,
      },
    };
  });
}
