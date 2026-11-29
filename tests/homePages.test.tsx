// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { StrictMode } from 'react';
import { App } from '../src/App';
import { Home } from '../src/pages/Home';
import { ContentProvider } from '../src/sanity/ContentProvider';
import type { PreviewStatus } from '../src/sanity/PreviewProvider';
import { ScrollTrigger } from '../src/motion/core';
import { homeQuery, project, slot, type HomeResult } from './fixtures/homeQuery';

const state = vi.hoisted(() => {
  const preview = { status: 'public' as PreviewStatus, revision: 0, refresh: vi.fn(), expire: vi.fn() };
  const media = { reduce: true };
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') && media.reduce,
    addEventListener() {}, removeEventListener() {},
  }));
  vi.stubGlobal('scrollTo', () => {});
  return { preview, media };
});
vi.mock('../src/sanity/PreviewProvider', () => ({ usePreview: () => state.preview }));
function heroEntrance(target: Element) {
  return gsap.getTweensOf(target).find(tween => tween.vars.opacity === 1)?.parent;
}

function defer<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { resolve, promise };
}

function tree(transport: Parameters<typeof ContentProvider>[0]['transport']) {
  return <MemoryRouter><ContentProvider transport={transport}><Home /></ContentProvider></MemoryRouter>;
}

function Navigation() {
  const navigate = useNavigate();
  return <>
    <button onClick={() => { void navigate('/work'); }}>Go to Work</button>
    <button onClick={() => { void navigate('/'); }}>Go to Home</button>
    <button onClick={() => { void navigate(-1); }}>Go Back</button>
  </>;
}

function app(transport: Parameters<typeof ContentProvider>[0]['transport'], initialPath = '/') {
  return <MemoryRouter initialEntries={[initialPath]}>
    <ContentProvider transport={transport}><Navigation /><App /></ContentProvider>
  </MemoryRouter>;
}
function source(loadHome: (active: boolean) => HomeResult | Promise<HomeResult>) {
  return vi.fn().mockImplementation(async (name: string, active: boolean) => name === 'homePage' ? loadHome(active) : []);
}
beforeEach(() => {
  state.preview.status = 'public';
  state.preview.revision = 0;
  state.media.reduce = true;
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Home content route', () => {
  it('renders authored inline hero runs, headings and CTA destinations in reduced motion', async () => {
    const data = homeQuery({
      heroLead: 'New introduction.',
      primaryCta: { label: 'Explore the archive', href: '/work?view=all' },
      aboutIntro: 'New About introduction.',
    });
    const heroLines = data.settings[0].heroLines!;
    heroLines[0].runs![0].text = 'Testing the';
    render(app(source(() => data)));
    const heading = await screen.findByRole('heading', { level: 1 });
    const lines = Array.from(heading.children);
    expect(lines.map(line => [line.tagName, line.textContent])).toEqual([
      ['SPAN', 'Testing the'], ['SPAN', 'invisible, one'], ['SPAN', 'experiment at a time.'],
    ]);
    expect(heading.querySelector('p')).toBeNull();
    expect(lines[1].querySelector('em')?.textContent).toBe('one');
    expect(heading.getAttribute('aria-label')).toBeNull();
    expect(lines.every(line => !heroEntrance(line))).toBe(true);
    expect(screen.getByText('New introduction.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Explore the archive' }).getAttribute('href')).toBe('/work?view=all');
    expect(screen.getByRole('link', { name: 'Get in touch' }).getAttribute('href')).toBe('#contact');
    expect(screen.getByRole('heading', { name: 'Who is behind the index' })).toBeTruthy();
    expect(screen.getByText('New About introduction.')).toBeTruthy();
  });

  it('shows links in featured order with archive-wide numbering and safe detail fallbacks', async () => {
    render(tree(source(() => homeQuery())));
    await screen.findByRole('heading', { name: 'Project second' });
    const links = screen.getAllByRole('link', { name: /Project (first|second)/ });
    expect(links.map(link => [link.querySelector('h3')?.textContent, link.querySelector('[data-decode]')?.textContent, link.getAttribute('href')])).toEqual([
      ['Project second', '02', '/work'], ['Project first', '01', '/work/first'],
    ]);
  });

  it('keeps loading, absent and failed Home content distinct and exposes retry', async () => {
    const pending = defer<HomeResult>();
    const transport = source(() => pending.promise);
    const view = render(tree(transport));
    expect(screen.getByText('Loading content…')).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    await act(async () => pending.resolve({ settings: [], order: [] }));
    expect(screen.getByText('No content is available yet.')).toBeTruthy();
    view.rerender(tree(source(() => Promise.reject(new Error('offline')))));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.preview.refresh).toHaveBeenCalledOnce();
  });

  it('never renders an invalid CTA and labels incomplete Home drafts', async () => {
    const invalid = homeQuery({ primaryCta: { label: 'Invalid CTA', href: '//unsafe.example' } });
    const transport = source(() => invalid);
    const view = render(tree(transport));
    await screen.findByRole('alert');
    expect(screen.queryByRole('link', { name: 'Invalid CTA' })).toBeNull();
    state.preview.status = 'active';
    view.rerender(tree(transport));
    await screen.findByText(/Incomplete draft/);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('shows project gaps only in draft preview and removes draft data during exit', async () => {
    state.preview.status = 'active';
    const cards = [
      slot('missing', 'missing', null), slot('incomplete', 'first', { ...project('first'), title: null }),
      slot('usable', 'second', project('second', false)),
    ];
    const transport = source(active => homeQuery({ heroLead: active ? 'Private draft lead.' : 'Public lead.', featuredProjects: cards }));
    const view = render(tree(transport));
    await screen.findByText('Private draft lead.');
    expect(screen.getByText('Featured project 1 is unavailable.').closest('a')).toBeNull();
    expect(screen.getByText('Featured project 2 is incomplete.').closest('a')).toBeNull();
    state.preview.status = 'exiting';
    view.rerender(tree(transport));
    expect(screen.queryByText('Private draft lead.')).toBeNull();
    state.preview.status = 'public';
    view.rerender(tree(transport));
    await screen.findByText('Public lead.');
    expect(screen.queryByText(/Featured project [12]/)).toBeNull();
    expect(screen.getByRole('link', { name: /Project second/ }).getAttribute('href')).toBe('/work');
  });

  it('keeps hero and cards through same-revision refreshes, independently replacing changed cards and heroes', async () => {
    const pending = defer<HomeResult>();
    const original = homeQuery();
    const edited = homeQuery({ featuredProjects: [
      slot('second-card', 'second', { ...project('second', false), _rev: 'edited', title: 'Edited card' }),
      slot('first-card', 'first'),
    ] });
    const requests = [original, pending.promise, edited, homeQuery({ _rev: 'edited-home', heroLead: 'Edited lead' })];
    const transport = source(() => requests.shift()!);
    const view = render(tree(transport));
    const heading = await screen.findByRole('heading', { level: 1 });
    const card = screen.getByRole('link', { name: /Project second/ });
    const refresh = () => { state.preview.revision++; view.rerender(tree(transport)); };

    refresh();
    expect(screen.getByRole('heading', { level: 1 })).toBe(heading);
    await act(async () => pending.resolve(structuredClone(original)));
    expect(screen.getByRole('heading', { level: 1 })).toBe(heading);
    expect(screen.getByRole('link', { name: /Project second/ })).toBe(card);
    refresh();
    expect(await screen.findByRole('link', { name: /Edited card/ })).not.toBe(card);
    expect(screen.getByRole('heading', { level: 1 })).toBe(heading);
    refresh();
    await screen.findByText('Edited lead');
    expect(screen.getByRole('heading', { level: 1 })).not.toBe(heading);
  });

  it('reveals whole lines once in Strict Mode while keeping authored text intact', async () => {
    state.media.reduce = false;
    const data = homeQuery({ metaAccent: '<b>Lab</b> &amp; optics' });
    const firstLine = 'Measuring\u00a0the';
    data.settings[0].heroLines![0].runs![0].text = firstLine;
    const transport = source(() => data);
    const view = render(<StrictMode>{app(transport)}</StrictMode>);
    const heading = await screen.findByRole('heading', { level: 1 });
    const lines = Array.from(heading.querySelectorAll<HTMLElement>('[data-hero-line]'));
    const entrance = heroEntrance(lines[0]);
    expect(entrance?.duration()).toBeCloseTo(0.82, 2);
    expect(heading.getAttribute('aria-label')).toBeNull();
    const label = screen.getByText('<b>Lab</b> &amp; optics');

    act(() => { entrance?.pause(0.03); });
    expect(Number(lines[0].style.opacity)).toBeGreaterThan(0);
    expect(lines[1].style.opacity).toBe('0');
    expect(lines[0].textContent).toBe(firstLine);
    expect(lines[0].children).toHaveLength(0);
    expect(lines[1].querySelector('em')?.textContent).toBe('one');
    expect(label.textContent).toBe('<b>Lab</b> &amp; optics');
    expect(label.children).toHaveLength(0);

    act(() => { entrance?.progress(1); });
    expect(lines.every(line => !line.style.transform && !line.style.opacity)).toBe(true);
    expect(view.container.querySelector<HTMLElement>('[data-hero-cta]')?.style.opacity).toBe('');
    expect(ScrollTrigger.getAll().some(trigger => trigger.trigger === heading.closest('section'))).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Go to Work' }));
    fireEvent.click(screen.getByRole('button', { name: 'Go Back' }));
    const returnedHeading = await screen.findByRole('heading', { level: 1 });
    const returnedLine = returnedHeading.firstElementChild!;
    expect(returnedHeading).not.toBe(heading);
    expect(heroEntrance(returnedLine)).toBeUndefined();
    expect(gsap.getTweensOf(returnedHeading.closest('main')!.parentElement!)).toHaveLength(0);
  });

  it.each(['/work', '/'])('keeps Home still after navigating from %s before the headline appears', async initialPath => {
    state.media.reduce = false;
    const pending = defer<HomeResult>();
    render(app(source(() => pending.promise), initialPath));
    if (initialPath === '/') fireEvent.click(screen.getByRole('button', { name: 'Go to Work' }));
    fireEvent.click(screen.getByRole('button', { name: initialPath === '/' ? 'Go Back' : 'Go to Home' }));
    await act(async () => pending.resolve(homeQuery()));
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heroEntrance(heading.firstElementChild!)).toBeUndefined();
    expect(gsap.getTweensOf(heading.closest('main')!.parentElement!)).toHaveLength(0);
  });

  it('keeps the hero visible on a CMS revision during the entrance', async () => {
    state.media.reduce = false;
    const transport = source(() => state.preview.revision ? homeQuery({ _rev: 'new-hero', heroLead: 'New lead' }) : homeQuery());
    const view = render(app(transport));
    const heading = await screen.findByRole('heading', { level: 1 });
    const entrance = heroEntrance(heading.firstElementChild!);
    expect(entrance).toBeTruthy();
    act(() => { entrance?.pause(0.3); });

    state.preview.revision++;
    view.rerender(app(transport));
    await screen.findByText('New lead');
    const updatedHeading = screen.getByRole('heading', { level: 1 });
    expect(updatedHeading).not.toBe(heading);
    expect(heroEntrance(updatedHeading.firstElementChild!)).toBeUndefined();
    expect(heading.firstElementChild?.getAttribute('style')).toBe('display: block;');
  });

  it('keeps authored label text literal when the section scramble settles', async () => {
    state.media.reduce = false;
    const labelText = '<b>Lab</b> &amp; optics';
    render(tree(source(() => homeQuery({
      workHeading: { eyebrow: labelText, title: 'Selected experiments' },
    }))));
    await screen.findByText('An introduction.');
    const eyebrow = screen.getByRole('heading', { name: 'Selected experiments' }).closest('header')!
      .querySelector<HTMLElement>('[data-decode]:nth-child(2)')!;

    act(() => {
      const trigger = ScrollTrigger.getAll().find(item => item.trigger === eyebrow && item.vars.onEnter);
      if (trigger) trigger.vars.onEnter?.(trigger);
      gsap.getTweensOf([eyebrow, eyebrow.firstChild]).forEach(tween => tween.progress(1));
    });
    expect(eyebrow.style.opacity).toBe('1');
    expect(eyebrow.textContent).toBe(labelText);
    expect(eyebrow.children).toHaveLength(0);
  });
});
