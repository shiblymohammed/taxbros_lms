/**
 * App-wide count of requests in flight, so one place (the wave bar under the top bar) can show that
 * the app is talking to the server, whichever screen started the request.
 *
 * `apiClient` reports every request here. Code that waits on something other than the API (a file
 * read, say) can wrap it in `track(promise)`.
 */

type Listener = (pending: number) => void;

let pending = 0;
const listeners = new Set<Listener>();

const emit = () => listeners.forEach((l) => l(pending));

export function beginActivity(): () => void {
  pending += 1;
  emit();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    pending = Math.max(0, pending - 1);
    emit();
  };
}

export function subscribeActivity(listener: Listener): () => void {
  listeners.add(listener);
  listener(pending);
  return () => {
    listeners.delete(listener);
  };
}

export function track<T>(promise: Promise<T>): Promise<T> {
  const end = beginActivity();
  return promise.finally(end);
}
