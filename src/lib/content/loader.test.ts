import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadArt } from './loader';

function browser(controller: object | null) {
  const put = vi.fn(async (_url: string, _res: Response) => {});
  const open = vi.fn(async (_name: string) => ({ put }));
  const fetch = vi.fn(async (_url: string) => new Response('<svg/>'));
  vi.stubEnv('PROD', true);
  vi.stubGlobal('navigator', { serviceWorker: { controller } });
  vi.stubGlobal('caches', { open });
  vi.stubGlobal('fetch', fetch);
  return { put, open, fetch };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('loadArt offline copy', () => {
  it('stores drawings from a page the service worker does not control yet', async () => {
    const { put, open, fetch } = browser(null);
    expect(await loadArt('a.1.svg')).toBe('<svg/>');
    await vi.waitFor(() => expect(put).toHaveBeenCalledOnce());
    expect(open).toHaveBeenCalledWith('norrsken-art');
    const [url, res] = put.mock.calls[0];
    expect(url).toBe(fetch.mock.calls[0][0]); // the worker looks drawings up by request URL
    expect(await res.text()).toBe('<svg/>');
  });

  it('leaves caching to the service worker once it controls the page', async () => {
    const { open } = browser({});
    expect(await loadArt('b.1.svg')).toBe('<svg/>');
    expect(open).not.toHaveBeenCalled();
  });

  it('still shows the drawing when Cache Storage fails', async () => {
    const { open } = browser(null);
    open.mockRejectedValue(new Error('no cache storage'));
    expect(await loadArt('c.1.svg')).toBe('<svg/>');
    await vi.waitFor(() => expect(open).toHaveBeenCalled());
  });
});
