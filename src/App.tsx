import { useLayoutEffect, useRef } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { ScrollToTop } from './components/layout/ScrollToTop';
import { Home } from './pages/Home';
import { About } from './pages/About';
import { Work } from './pages/Work';
import { ProjectPage } from './pages/ProjectPage';
import { Writing } from './pages/Writing';
import { ArticlePage } from './pages/ArticlePage';

export function App() {
  const { pathname } = useLocation();
  const homeEntrancePending = useRef(pathname === '/');
  useLayoutEffect(() => {
    if (pathname !== '/') homeEntrancePending.current = false;
  }, [pathname]);

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home entrancePending={homeEntrancePending} />} />
          <Route path="/about" element={<About />} />
          <Route path="/work" element={<Work />} />
          <Route path="/work/:slug" element={<ProjectPage />} />
          <Route path="/writing" element={<Writing />} />
          <Route path="/writing/:slug" element={<ArticlePage />} />
        </Route>
      </Routes>
    </>
  );
}
