import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './infrastructure/styles/global.css';
import App from './App.tsx';

const elementoRaiz = document.getElementById('root');
if (!elementoRaiz) {
  throw new Error('Elemento #root nao encontrado no DOM.');
}

createRoot(elementoRaiz).render(
  <StrictMode>
    <App />
  </StrictMode>
);
