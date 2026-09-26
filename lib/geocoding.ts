import * as Location from "expo-location";

type Coordinate = {
  latitude: number;
  longitude: number;
};

function formatGeocodedAddress(
  place: Location.LocationGeocodedAddress,
): string {
  if (place.street && place.city && place.street !== place.city) {
    return place.street;
  }

  const candidates = [
    place.name,
    place.street,
    place.district,
    place.city,
    place.subregion,
    place.region,
  ];

  for (const candidate of candidates) {
    if (candidate) {
      return candidate;
    }
  }

  return "Unknown location";
}

export function formatStreetAddress(
  place: Location.LocationGeocodedAddress,
): string {
  const streetLine = [place.streetNumber, place.street]
    .filter(Boolean)
    .join(" ");

  if (streetLine) {
    if (place.city && !streetLine.includes(place.city)) {
      return `${streetLine}, ${place.city}`;
    }
    return streetLine;
  }

  return formatGeocodedAddress(place);
}

function formatCoordinateFallback({ latitude, longitude }: Coordinate): string {
  return `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
}

export async function reverseGeocodePlaceName(
  coordinate: Coordinate,
): Promise<string> {
  try {
    const results = await Location.reverseGeocodeAsync(coordinate);
    const place = results[0];
    if (!place) {
      return formatCoordinateFallback(coordinate);
    }
    return formatGeocodedAddress(place);
  } catch {
    return formatCoordinateFallback(coordinate);
  }
}

export async function reverseGeocodeStreetAddress(
  coordinate: Coordinate,
): Promise<string> {
  try {
    const results = await Location.reverseGeocodeAsync(coordinate);
    const place = results[0];
    if (!place) {
      return formatCoordinateFallback(coordinate);
    }
    return formatStreetAddress(place);
  } catch {
    return formatCoordinateFallback(coordinate);
  }
}

export async function buildJourneyRouteTitle(
  start: Coordinate,
  end: Coordinate | null,
): Promise<string> {
  if (!end) {
    return reverseGeocodePlaceName(start);
  }

  const [startName, endName] = await Promise.all([
    reverseGeocodePlaceName(start),
    reverseGeocodePlaceName(end),
  ]);

  if (startName === endName) {
    return startName;
  }

  return `${startName} to ${endName}`;
}

export async function resolveJourneyListItemTitle(
  item: {
    id: number;
    title: string | null;
    startLatitude: number | null;
    startLongitude: number | null;
    endLatitude: number | null;
    endLongitude: number | null;
  },
  saveTitle: (journeyId: number, title: string) => Promise<void>,
): Promise<string | null> {
  if (item.title) {
    return item.title;
  }

  if (item.startLatitude == null || item.startLongitude == null) {
    return null;
  }

  const end =
    item.endLatitude != null && item.endLongitude != null
      ? { latitude: item.endLatitude, longitude: item.endLongitude }
      : null;

  const title = await buildJourneyRouteTitle(
    { latitude: item.startLatitude, longitude: item.startLongitude },
    end,
  );

  await saveTitle(item.id, title);
  return title;
}
