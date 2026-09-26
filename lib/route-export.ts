import {
  ImageFormat,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkCanvas,
} from "@shopify/react-native-skia";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import {
  routeMarkerRadii,
  scaleExportStyle,
  type RouteExportStyle,
  type SchematicPoint,
} from "@/lib/route-schematic";

type ExportRoutePngOptions = {
  width: number;
  height: number;
  startPoint?: SchematicPoint | null;
  endPoint?: SchematicPoint | null;
};

function createStrokePaint(color: string, width: number) {
  const paint = Skia.Paint();
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setColor(Skia.Color(color));
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  paint.setAntiAlias(true);
  return paint;
}

function drawMarker(
  canvas: SkCanvas,
  point: SchematicPoint,
  fill: string,
  radius: number,
) {
  const paint = Skia.Paint();
  paint.setStyle(PaintStyle.Fill);
  paint.setColor(Skia.Color(fill));
  paint.setAntiAlias(true);
  canvas.drawCircle(point.x, point.y, radius, paint);
}

function drawRouteMarkers(
  canvas: SkCanvas,
  style: RouteExportStyle,
  startPoint?: SchematicPoint | null,
  endPoint?: SchematicPoint | null,
) {
  if (!style.showMarkers) return;

  const { outer, inner } = routeMarkerRadii(
    style.casingWidth,
    style.strokeWidth,
  );

  if (startPoint) {
    if (style.casingWidth > 0) {
      drawMarker(canvas, startPoint, style.casingColor, outer);
    }
    drawMarker(canvas, startPoint, style.startMarkerColor, inner);
  }

  if (endPoint) {
    if (style.casingWidth > 0) {
      drawMarker(canvas, endPoint, style.casingColor, outer);
    }
    drawMarker(canvas, endPoint, style.endMarkerColor, inner);
  }
}

export async function exportRoutePngToFile(
  journeyId: number,
  selectedPathD: string,
  style: RouteExportStyle,
  options: ExportRoutePngOptions,
): Promise<string> {
  if (Platform.OS === "web") {
    throw new Error("Route export is not supported on web.");
  }

  const exportDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  if (!exportDir) {
    throw new Error("File storage is unavailable on this device.");
  }

  const { width, height } = options;
  const scaledStyle = scaleExportStyle(style, width, height);
  const surface = Skia.Surface.Make(width, height);
  if (!surface) {
    throw new Error("Unable to create export surface.");
  }

  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color("transparent"));

  if (selectedPathD.length > 0) {
    const path = Skia.Path.MakeFromSVGString(selectedPathD);
    if (path) {
      if (scaledStyle.casingWidth > 0) {
        canvas.drawPath(
          path,
          createStrokePaint(scaledStyle.casingColor, scaledStyle.casingWidth),
        );
      }

      canvas.drawPath(
        path,
        createStrokePaint(scaledStyle.strokeColor, scaledStyle.strokeWidth),
      );
    }
  }

  drawRouteMarkers(
    canvas,
    scaledStyle,
    options.startPoint,
    options.endPoint,
  );

  const base64 = surface
    .makeImageSnapshot()
    .encodeToBase64(ImageFormat.PNG);

  const destination = `${exportDir}driving-journal-route-${journeyId}-${Date.now()}.png`;
  await FileSystem.writeAsStringAsync(destination, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return destination;
}

export async function shareRoutePngFile(destination: string): Promise<void> {
  const uri = destination.startsWith("file://")
    ? destination
    : `file://${destination}`;
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) {
    throw new Error("Export file was not created.");
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error("Sharing is not available on this device.");
  }

  await Sharing.shareAsync(uri, {
    mimeType: "image/png",
    UTI: "public.png",
    dialogTitle: "Export route map",
  });
}
