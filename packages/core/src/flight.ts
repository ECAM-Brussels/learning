import { OBSERVE } from 'solid-js'

/**
 * Marks a promise made from others as started when the earliest of them was.
 * The router marks the requests it preloads, so that Solid doesn't take a memo reading one,
 * once the page has loaded, for a request that starts only then (an `ASYNC_WATERFALL`);
 * a promise awaiting them is new and has no such mark unless given one.
 * Does nothing in production, where `OBSERVE` is undefined.
 */
export function startedWith<T>(flight: Promise<T>, ...sources: unknown[]): Promise<T> {
  const slot = OBSERVE?.attribution
  if (!slot) return flight
  const origins = sources
    .filter((source): source is object => typeof source === 'object' && source !== null)
    .map((source) => slot.flightOrigin(source))
    .filter((origin) => origin !== undefined)
  if (origins.length > 0) slot.markFlight(flight, Math.min(...origins))
  return flight
}

/** The answer saved remotely, else the one saved on this device, both asked at once. */
export function remoteOrLocal<R, L>(remote: Promise<R>, local: L | Promise<L>) {
  return startedWith((async () => (await remote) ?? (await local))(), remote, local)
}
