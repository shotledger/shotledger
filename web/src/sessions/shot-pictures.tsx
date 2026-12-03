// The phone's two pictures of where shots land, on the web: the plot
// (app/src/components/group-plot.tsx) and the heat map
// (app/src/components/shot-heatmap.tsx), drawn by the session report's SVG
// strings (shared/src/export/session-report.ts). Shown as an <img> with a
// data: URL, which the CSP allows (img-src data:); nothing becomes markup.
import { heatDensitySvg, targetFaceSvg } from '@shotledger/shared/src/export/session-report';
import type { TargetFaceDefinition } from '@shotledger/shared/src/target-scoring/targets';

type Mark = { xMm: number; yMm: number; caliberMm: number };

const SIZE_PX = 300;

const dataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function ShotPicture({
  kind,
  target,
  marks,
  label,
  testId,
}: {
  kind: 'plot' | 'heatmap';
  target: TargetFaceDefinition;
  marks: readonly Mark[];
  label: string;
  testId?: string;
}) {
  const svg =
    kind === 'heatmap'
      ? heatDensitySvg(target, marks, SIZE_PX)
      : targetFaceSvg(target, marks, SIZE_PX);
  return (
    <img
      className="shot-picture"
      src={dataUrl(svg)}
      alt={label}
      width={SIZE_PX}
      height={SIZE_PX}
      data-testid={testId}
    />
  );
}
