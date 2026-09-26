import { Polyline } from "react-native-maps";

import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

type Coordinate = {
  latitude: number;
  longitude: number;
};

type RoutePolylineProps = {
  coordinates: Coordinate[];
  color?: string;
};

const ROUTE_STROKE_WIDTH = 8;
const ROUTE_CASING_WIDTH = 12;

export function RoutePolyline({ coordinates, color }: RoutePolylineProps) {
  const colorScheme = useColorScheme();
  const strokeColor = color ?? Colors.light.tint;
  const casingColor = colorScheme === "dark" ? "#374151" : "#ffffff";

  if (coordinates.length < 2) return null;

  return (
    <>
      <Polyline
        coordinates={coordinates}
        strokeColor={casingColor}
        strokeWidth={ROUTE_CASING_WIDTH}
        lineCap="round"
        lineJoin="round"
      />
      <Polyline
        coordinates={coordinates}
        strokeColor={strokeColor}
        strokeWidth={ROUTE_STROKE_WIDTH}
        lineCap="round"
        lineJoin="round"
      />
    </>
  );
}
