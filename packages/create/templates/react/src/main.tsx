import './style.css';

import { WebKrnlProvider } from '@webkrnl/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { Home } from './pages/Home';
import { createAppPlatform } from './platform';

const platform = createAppPlatform();
const router = createBrowserRouter([{ path: '/', Component: Home }]);

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    {/* The provider starts the platform, and Page scope follows the router. */}
    <WebKrnlProvider platform={platform} router={router}>
      <RouterProvider router={router} />
    </WebKrnlProvider>
  </StrictMode>,
);
