import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { ConfirmacaoProvider } from './components/Confirmacao';
import { desligarSugestoesDoNavegador } from './lib/semSugestoes';
import './styles.css';

desligarSugestoesDoNavegador();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ConfirmacaoProvider>
        <App />
      </ConfirmacaoProvider>
    </BrowserRouter>
  </StrictMode>,
);
