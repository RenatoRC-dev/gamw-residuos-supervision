import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { createAppRouter } from './app/router';
import './app/styles.css';
import './shared/ui/Institucional';
// Sistema de producto v3: se carga después de los estilos heredados para que sus tokens y layouts prevalezcan.
import './shared/ui/civitraza.css';

const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={createAppRouter()} />
  </StrictMode>,
);
