import Svg, { Circle, Path } from "react-native-svg";

import {
  DEFAULT_ROUTE_EXPORT_STYLE,
  effectiveCasingWidth,
  routeMarkerRadii,
  ROUTE_CONTEXT_STROKE_COLOR,
  SCHEMATIC_SIZE,
  type RouteExportStyle,
  type SchematicPoint,
} from "@/lib/route-schematic";

type RouteSchematicSvgProps = {
  selectedPathD: string;
  contextPathD?: string | null;
  startPoint?: SchematicPoint | null;
  endPoint?: SchematicPoint | null;
  canvasWidth?: number;
  canvasHeight?: number;
  showMarkers?: boolean;
  contextOpacity?: number;
  style?: RouteExportStyle;
};

export function RouteSchematicSvg({
  selectedPathD,
  contextPathD,
  startPoint,
  endPoint,
  canvasWidth = SCHEMATIC_SIZE,
  canvasHeight = SCHEMATIC_SIZE,
  showMarkers,
  contextOpacity = 0.18,
  style = DEFAULT_ROUTE_EXPORT_STYLE,
}: RouteSchematicSvgProps) {
  const shouldShowMarkers = showMarkers ?? style.showMarkers;
  const casingWidth = effectiveCasingWidth(style);
  const { outer: markerRadius, inner: markerInnerRadius } = routeMarkerRadii(
    casingWidth,
    style.strokeWidth,
  );

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
      preserveAspectRatio="xMidYMid meet"
    >
      {contextPathD ? (
        <Path
          d={contextPathD}
          stroke={ROUTE_CONTEXT_STROKE_COLOR}
          strokeWidth={style.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={contextOpacity}
        />
      ) : null}

      {selectedPathD.length > 0 ? (
        <>
          {casingWidth > 0 ? (
            <Path
              d={selectedPathD}
              stroke={style.casingColor}
              strokeWidth={casingWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ) : null}
          <Path
            d={selectedPathD}
            stroke={style.strokeColor}
            strokeWidth={style.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      ) : null}

      {shouldShowMarkers && startPoint ? (
        <>
          {casingWidth > 0 ? (
            <Circle
              cx={startPoint.x}
              cy={startPoint.y}
              r={markerRadius}
              fill={style.casingColor}
            />
          ) : null}
          <Circle
            cx={startPoint.x}
            cy={startPoint.y}
            r={markerInnerRadius}
            fill={style.startMarkerColor}
          />
        </>
      ) : null}

      {shouldShowMarkers && endPoint ? (
        <>
          {casingWidth > 0 ? (
            <Circle
              cx={endPoint.x}
              cy={endPoint.y}
              r={markerRadius}
              fill={style.casingColor}
            />
          ) : null}
          <Circle
            cx={endPoint.x}
            cy={endPoint.y}
            r={markerInnerRadius}
            fill={style.endMarkerColor}
          />
        </>
      ) : null}
    </Svg>
  );
}
