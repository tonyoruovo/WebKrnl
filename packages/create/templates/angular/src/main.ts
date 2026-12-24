import { provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { provideWebKrnl } from '@webkrnl/angular';

import { App } from './app/app';
import { Home } from './app/home';
import { createAppPlatform } from './platform';

bootstrapApplication(App, {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter([{ path: '', component: Home }]),
    // Provides the platform and starts it. Page scope follows the router.
    provideWebKrnl(createAppPlatform(), { router: Router }),
  ],
}).catch((error: unknown) => console.error(error));
