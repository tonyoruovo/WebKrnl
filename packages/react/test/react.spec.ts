/**
 * The React adapter (docs/ARCHITECTURE.md §26.1), in Node: server rendering,
 * the route source with a double of a data router, and the error outside a
 * provider. The subscriptions need a DOM: react.browser.spec.ts tests them.
 */
import type { IView } from '@webkrnl/core';
import { createPlatform, type IPlatform } from '@webkrnl/platform';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import {
  WebKrnlNotInstalledError,
  WebKrnlProvider,
  createReactRouterRouteSource,
  usePlatform,
  useUnit,
  useView,
  type IReactRouterState,
} from '../src';

const platforms: IPlatform[] = [];
afterEach(async () => {
  for (const platform of platforms.splice(0)) await platform.stop();
});

describe('React adapter in Node', () => {
  it('renders the snapshot of a view on the server', () => {
    const view: IView<string> = { getSnapshot: () => 'ready', subscribe: () => () => {} };
    const Status = () => createElement('span', null, useView(view));
    expect(renderToString(createElement(Status))).toBe('<span>ready</span>');
  });

  it('gives the platform of the provider, and a unit that does not run as undefined', () => {
    const platform = createPlatform({
      appName: `react-${Date.now()}`,
      routes: null,
      persistence: false,
    });
    platforms.push(platform);
    const seen: unknown[] = [];
    const Probe = () => {
      seen.push(usePlatform(), useUnit('state/settings'));
      return null;
    };
    renderToString(
      createElement(WebKrnlProvider, { platform, start: false }, createElement(Probe)),
    );
    expect(seen).toEqual([platform, undefined]);
  });

  it('throws WebKrnlNotInstalledError outside a provider', () => {
    const Probe = () => (usePlatform(), null);
    expect(() => renderToString(createElement(Probe))).toThrow(WebKrnlNotInstalledError);
  });

  it('follows a data router, and calls the listener only when the path changes', () => {
    let state: IReactRouterState = { location: { pathname: '/' } };
    const listeners = new Set<(state: IReactRouterState) => void>();
    const router = {
      get state() {
        return state;
      },
      subscribe(listener: (state: IReactRouterState) => void) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    };
    const navigate = (pathname: string) => {
      state = { location: { pathname } };
      listeners.forEach((listener) => listener(state));
    };
    const source = createReactRouterRouteSource(router);
    const paths: string[] = [];
    const stop = source.subscribe((path) => paths.push(path));
    navigate('/'); // a loading state of the same path
    navigate('/settings');
    navigate('/settings');
    expect(paths).toEqual(['/settings']);
    expect(source.current()).toBe('/settings');
    stop();
    expect(listeners.size).toBe(0);
  });
});
