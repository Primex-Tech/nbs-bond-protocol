import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () => import('./dashboard/dashboard.component').then(m => m.DashboardComponent),
  },
  {
    path: 'projects',
    loadChildren: () => import('./projects/projects.routes'),
  },
  {
    path: 'marketplace',
    loadChildren: () => import('./marketplace/marketplace.routes'),
  },
  {
    path: 'bonds',
    loadChildren: () => import('./bonds/bonds.routes'),
  },
  {
    path: 'retirements',
    loadComponent: () => import('./retirements/retirements.component').then(m => m.RetirementsComponent),
  },
  {
    path: 'governance',
    loadComponent: () => import('./governance/governance.component').then(m => m.GovernanceComponent),
  },
  {
    path: 'oracle',
    loadComponent: () => import('./oracle/oracle.component').then(m => m.OracleComponent),
  },
  {
    path: 'auth',
    loadChildren: () => import('./auth/auth.routes'),
  },
  {
    path: 'not-found',
    loadComponent: () => import('./not-found/not-found.component').then(m => m.NotFoundComponent),
  },
  {
    path: '**',
    loadComponent: () => import('./not-found/not-found.component').then(m => m.NotFoundComponent),
  },
];
