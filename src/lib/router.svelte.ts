// Tiny hash router (#/level/L042/teach). Hash routes never 404 on GitHub Pages.

export interface Route {
  name: string;
  params: Record<string, string>;
  path: string;
}

const TABLE: [RegExp, string, string[]][] = [
  [/^\/?$/, 'home', []],
  [/^\/level\/([^/]+)$/, 'level', ['id']],
  [/^\/level\/([^/]+)\/(teach|practice|test)$/, 'lesson', ['id', 'part']],
  [/^\/train(?:\/(quick))?$/, 'train', ['quick']],
  [/^\/words$/, 'words', []],
  [/^\/words\/([^/]+)$/, 'word', ['id']],
  [/^\/stats$/, 'stats', []],
  [/^\/settings$/, 'settings', []],
  [/^\/debug$/, 'debug', []],
];

function parse(hash: string): Route {
  const path = decodeURIComponent(hash.replace(/^#/, '')) || '/';
  for (const [re, name, keys] of TABLE) {
    const m = path.match(re);
    if (m) {
      const params: Record<string, string> = {};
      keys.forEach((k, i) => {
        if (m[i + 1] !== undefined) params[k] = m[i + 1];
      });
      return { name, params, path };
    }
  }
  return { name: 'home', params: {}, path: '/' };
}

type Guard = (to: Route) => boolean | Promise<boolean>;

class Router {
  route = $state<Route>(parse(typeof location === 'undefined' ? '' : location.hash));
  private guard: Guard | null = null;
  private restoring = false;

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('hashchange', () => void this.onChange());
  }

  private async onChange(): Promise<void> {
    if (this.restoring) {
      this.restoring = false;
      return;
    }
    const to = parse(location.hash);
    if (this.guard) {
      const from = this.route;
      const ok = await this.guard(to);
      if (!ok) {
        this.restoring = true;
        history.pushState(null, '', `#${from.path}`);
        this.restoring = false;
        return;
      }
      this.guard = null;
    }
    this.route = to;
    window.scrollTo({ top: 0 });
  }

  go(path: string, replace = false): void {
    const url = `#${path}`;
    if (replace) {
      history.replaceState(null, '', url);
      void this.onChange();
    } else {
      location.hash = path;
    }
  }

  back(fallback = '/'): void {
    if (history.length > 1) history.back();
    else this.go(fallback, true);
  }

  /** While set, leaving the current screen asks first (back gesture included). */
  setGuard(g: Guard | null): void {
    this.guard = g;
  }
}

export const router = new Router();
