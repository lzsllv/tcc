import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { AppProvider } from '../context/AppProvider.jsx';
import AppRoutes from './AppRoutes.jsx';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

test('redireciona uma rota protegida para o login sem sessão', async () => {
  render(
    <AppProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    </AppProvider>,
  );

  expect(await screen.findByRole('heading', { name: 'Bem-vindo de volta' })).toBeTruthy();
});

test('mantém a landing page na raiz mesmo com uma sessão ativa', async () => {
  localStorage.setItem('precifique:backend-session:v1', JSON.stringify({
    user: { id: 'user-1', name: 'Ana Local', email: 'ana@example.com' },
  }));

  render(
    <AppProvider>
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    </AppProvider>,
  );

  expect(await screen.findByRole('heading', { name: /Preço certo/ })).toBeTruthy();
  expect(screen.getAllByRole('link', { name: 'Entrar' })
    .every(link => link.getAttribute('href') === '/login')).toBe(true);
});
