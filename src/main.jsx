import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import AccessGate from './components/AccessGate.jsx';
import './styles/index.css';
import './styles/access.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AccessGate />
  </StrictMode>,
);
