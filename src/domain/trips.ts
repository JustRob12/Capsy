export type Point = { lat: number; lon: number; at: number; accuracy?: number | null };
export type TripState = {
  /** Where the person last stayed. */
  stay?: Point;
  /** When they were last seen there. */
  leftAt?: number;
  /** A place that may be the arrival, until they have stayed long enough. */
  maybe?: Point;
};
export type Arrival = { from: Point; to: Point; leftAt: number; arrivedAt: number; km: number };

export const STAY_RADIUS_KM = 0.3;
export const STAY_MS = 8 * 60000;

export const distanceKm = (a: Point, b: Point) => {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** Takes one location at a time and reports a trip once the person has settled somewhere far. */
export const step = (state: TripState, p: Point, minKm: number): { state: TripState; arrival?: Arrival } => {
  if (p.accuracy && p.accuracy > 500) return { state };
  const { stay, maybe } = state;
  if (!stay) return { state: { stay: p, leftAt: p.at } };
  if (p.at < (maybe?.at ?? state.leftAt ?? stay.at)) return { state };
  // The phone reports a new place only after moving, so a long quiet stretch means they stayed.
  if (maybe && p.at - maybe.at >= STAY_MS) {
    const km = distanceKm(stay, maybe);
    const next: TripState = { stay: maybe, leftAt: p.at };
    if (distanceKm(maybe, p) > STAY_RADIUS_KM) next.maybe = p;
    return km >= minKm ? { state: next, arrival: { from: stay, to: maybe, leftAt: state.leftAt ?? stay.at, arrivedAt: maybe.at, km } } : { state: next };
  }
  if (distanceKm(stay, p) <= STAY_RADIUS_KM) return { state: { stay, leftAt: p.at } };
  if (!maybe || distanceKm(maybe, p) > STAY_RADIUS_KM) return { state: { ...state, maybe: p } };
  return { state };
};

/** The same route in both directions shares one key. */
export const routeKey = (a: string, b: string) => [a, b].map((s) => s.trim().toLowerCase()).sort().join(' | ');
