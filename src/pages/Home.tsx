import { Fragment, useRef, type RefObject } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { Button } from '../components/ui/Button';
import { TextLink } from '../components/ui/TextLink';
import { SectionHeading } from '../components/ui/SectionHeading';
import { ProjectCard } from '../components/cards/ProjectCard';
import { useContentLayout } from '../hooks/useContentLayout';
import { useStagger } from '../hooks/useStagger';
import { useMagnetic } from '../hooks/useMagnetic';
import { DUR, EASE, HERO_LINE_STAGGER, REVEAL_RISE, prefersReducedMotion } from '../motion/core';
import { useAboutContent } from '../sanity/useAboutContent';
import { useContent } from '../sanity/ContentProvider';
import { usePreview } from '../sanity/PreviewProvider';
import { adaptHome, type HomeView } from '../sanity/homeContent';
import { HomeValidationError } from '../sanity/homeValidation';
import { IncompleteContentError } from '../sanity/projectAdapters';
import { ContentPageState } from '../components/ui/ContentPageState';
import { ContentState } from '../components/ui/ContentState';

const M = 'var(--page-margin)';

type HomeEntrance = { entrancePending?: RefObject<boolean> };

export function Home({ entrancePending }: HomeEntrance) {
  const result = useContent('homePage');
  const { status, refresh } = usePreview();
  if (result.status !== 'ready') return <ContentPageState result={result} retry={refresh} />;

  let page: HomeView | null;
  try {
    page = adaptHome(result.data, status === 'active');
  } catch (error) {
    if (!(error instanceof HomeValidationError || error instanceof IncompleteContentError)) throw error;
    return <ContentPageState result={status === 'active' ? { status: 'incomplete', data: null } :
      { status: 'error', message: 'Home content is incomplete. Please try again later.' }} retry={refresh} />;
  }
  if (!page) return <ContentPageState result={{ status: 'empty' }} retry={refresh} />;

  return (
    <main style={{ overflowWrap: 'anywhere' }}>
      <HomeHero key={page.homeRevision} page={page} entrancePending={entrancePending} />

      <section style={{ padding: `clamp(20px,4vh,44px) ${M} 0`, maxWidth: 'var(--measure-wide)', margin: '0 auto' }}>
        {/* Heading copy changes replace the nodes owned by SplitText. */}
        <SectionHeading key={JSON.stringify(page.workHeading)} index="01" {...page.workHeading} />
        <FeaturedProjects key={page.revision} projects={page.featuredProjects} />
        <div style={{ marginTop: 28 }}>
          <TextLink variant="arrow" href={page.archiveLink.href}>
            {page.archiveLink.label}
          </TextLink>
        </div>
      </section>

      <section style={{ padding: `clamp(64px,10vh,120px) ${M} clamp(24px,6vh,64px)`, maxWidth: 'var(--measure-wide)', margin: '0 auto' }}>
        <SectionHeading key={JSON.stringify(page.aboutHeading)} index="02" {...page.aboutHeading} />
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', gap: 56, marginTop: 32, alignItems: 'start' }}>
          <div>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--t-md)', lineHeight: 'var(--lh-normal)', color: 'var(--text-secondary)', margin: 0, maxWidth: 'var(--measure-read)' }}>
              {page.aboutIntro}
            </p>
            <div style={{ marginTop: 22 }}>
              <TextLink variant="arrow" href={page.aboutLink.href}>
                {page.aboutLink.label}
              </TextLink>
            </div>
          </div>
          <HomeFacts />
        </div>
      </section>
    </main>
  );
}

function HomeHero({ page, entrancePending }: HomeEntrance & { page: HomeView }) {
  const heroRef = useRef<HTMLElement>(null);
  const playEntrance = useRef<boolean | undefined>(undefined);
  const ctaMagnet = useMagnetic<HTMLDivElement>({ strength: 0.25 });

  useGSAP(
    () => {
      if (!entrancePending) return;
      // Strict Mode can rerun setup for the same hero. A new hero gets a new ref.
      playEntrance.current ??= entrancePending.current;
      if (!playEntrance.current) return;
      entrancePending.current = false;
      if (prefersReducedMotion()) return;

      gsap.timeline({ defaults: { ease: EASE.out, clearProps: 'opacity,transform' } })
        .fromTo('[data-hero-meta]', { opacity: 0 }, { opacity: 1, duration: DUR.base }, 0)
        .fromTo(
          '[data-hero-line]',
          { opacity: 0, y: REVEAL_RISE / 2 },
          { opacity: 1, y: 0, duration: DUR.slow, stagger: HERO_LINE_STAGGER },
          0,
        )
        .fromTo('[data-hero-lead], [data-hero-cta]', { opacity: 0 }, { opacity: 1, duration: DUR.base }, DUR.base);
    },
    { scope: heroRef },
  );

  return (
    <section ref={heroRef} style={{ padding: `clamp(64px,12vh,150px) ${M} clamp(48px,9vh,90px)`, maxWidth: 'var(--measure-wide)', margin: '0 auto' }}>
      <div
        data-hero-meta
        style={{
          display: 'flex',
          gap: 18,
          flexWrap: 'wrap',
          marginBottom: 28,
          fontFamily: 'var(--font-mono)',
          fontSize: 'var(--t-micro)',
          letterSpacing: 'var(--track-label)',
          textTransform: 'uppercase',
        }}
      >
        <span style={{ color: 'var(--text-accent)' }}>
          {page.metaAccent}
        </span>
        <span style={{ color: 'var(--text-muted)' }}>
          {page.metaMuted}
        </span>
      </div>

      <h1
        style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--t-mega)', fontWeight: 300, lineHeight: 'var(--lh-tight)', letterSpacing: 'var(--track-mega)', margin: 0, color: 'var(--text-strong)' }}
      >
        {page.heroLines.map(line => (
          <span key={line.key} data-hero-line style={{ display: 'block' }}>
            {line.runs.map(run => run.emphasis
              ? <em key={run.key} style={{ fontStyle: 'italic', color: 'var(--text-accent)' }}>{run.text}</em>
              : <Fragment key={run.key}>{run.text}</Fragment>)}
          </span>
        ))}
      </h1>

      <p
        data-hero-lead
        style={{ maxWidth: '48ch', marginTop: 30, fontFamily: 'var(--font-serif)', fontSize: 'var(--t-md)', color: 'var(--text-secondary)', lineHeight: 'var(--lh-normal)' }}
      >
        {page.heroLead}
      </p>

      <div data-hero-cta style={{ display: 'flex', gap: 16, marginTop: 36, alignItems: 'center', flexWrap: 'wrap' }}>
        <div ref={ctaMagnet} style={{ display: 'inline-block' }}>
          <Button variant="accent" href={page.primaryCta.href} iconRight="→" style={{ whiteSpace: 'normal' }}>
            {page.primaryCta.label}
          </Button>
        </div>
        <TextLink variant="arrow" href={page.contactCta.href}>
          {page.contactCta.label}
        </TextLink>
      </div>
    </section>
  );
}

function FeaturedProjects({ projects }: { projects: HomeView['featuredProjects'] }) {
  const gridRef = useStagger<HTMLDivElement>();
  useContentLayout(gridRef);
  return (
    <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: 16, marginTop: 32 }}>
      {projects.map(project => (
        <div key={project.key}>
          {project.card ? <ProjectCard {...project.card} href={project.href} /> : <p role="status">{project.notice}</p>}
        </div>
      ))}
    </div>
  );
}

function HomeFacts() {
  const { result, refresh } = useAboutContent();
  if (result.status !== 'ready') return <ContentState result={result} retry={refresh} emptyMessage="No About facts available." />;
  return (
    <div style={{ borderTop: '1px solid var(--border-hairline)' }}>
      {result.data.page.gaps.includes('facts') && <p role="status">Incomplete draft — add facts in Studio.</p>}
      {result.data.page.facts.filter(f => f.showOnHome).map((f) => (
        <div key={f.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '16px 0', borderBottom: '1px solid var(--border-hairline)' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--t-micro)', letterSpacing: 'var(--track-label)', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            {f.label}
          </span>
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--t-sm)', color: f.emphasized ? 'var(--text-accent)' : 'var(--text-body)', textAlign: 'right' }}>
            {f.value}
          </span>
        </div>
      ))}
    </div>
  );
}
