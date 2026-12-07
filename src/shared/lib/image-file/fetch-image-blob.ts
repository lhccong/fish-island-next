export async function fetchImageBlob(url: string, signal: AbortSignal): Promise<Blob | null> {
  let response: Response;
  try {
    response = await fetch(url, { referrerPolicy: 'no-referrer', priority: 'low', signal });
  } catch (error) {
    // Opaque cross-origin images may still be displayed through an image element.
    signal.throwIfAborted();
    if (error instanceof TypeError) return null;
    throw error;
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Image request failed (${response.status})`);
  }
  return response.blob();
}
