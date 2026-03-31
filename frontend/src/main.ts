/**
 * VSNAP.AI Frontend Entry Point (Angular)
 *
 * This file bootstraps the Angular application using the root component and configuration.
 * To run the development server, use 'npm run dev' from the frontend directory.
 */
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig)
    .catch((err) => console.error(err));
