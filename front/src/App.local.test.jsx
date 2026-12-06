import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import api from './services/api.js';
import App from './App.jsx';

vi.mock('./services/api.js', () => ({
  default: {
    delete: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

beforeEach(() => {
  localStorage.clear();
  window.history.pushState({}, '', '/cadastro');
  api.get.mockReset().mockResolvedValue({ data: { sucesso: true, dados: [] } });
  api.post.mockReset().mockImplementation(path => Promise.resolve({
    data: {
      sucesso: true,
      dados: path === '/login'
        ? { id_usuario: 1, nome_usuario: 'Ana Local', email_usuario: 'ana@example.com' }
        : {},
    },
  }));
  api.patch.mockReset().mockResolvedValue({ data: { sucesso: true, dados: {} } });
  api.put.mockReset().mockResolvedValue({ data: { sucesso: true, dados: {} } });
  api.delete.mockReset().mockResolvedValue({ data: { sucesso: true, dados: {} } });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('cadastra, encerra e restaura uma sessão autenticada pelo backend', async () => {
  render(<App />);

  expect(screen.getByText('Crie sua conta para acessar o sistema.')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Nome completo'), { target: { value: 'Ana Local' } });
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ANA@EXAMPLE.COM' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'segredo-local' } });
  fireEvent.change(screen.getByLabelText('Confirmar senha'), { target: { value: 'segredo-local' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Criar conta' })));

  expect(await screen.findByRole('heading', { name: 'Olá, Ana' })).toBeTruthy();
  expect(api.post).toHaveBeenNthCalledWith(1, '/usuarios', {
    nome_usuario: 'Ana Local',
    email_usuario: 'ana@example.com',
    senha_usuario: 'segredo-local',
  });
  expect(localStorage.getItem('precifique:backend-session:v1')).toContain('"id":1');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /Sair/ })));
  expect(await screen.findByRole('heading', { name: 'Bem-vindo de volta' })).toBeTruthy();

  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: ' ana@example.com ' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'segredo-local' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Entrar' })));

  expect(await screen.findByRole('heading', { name: 'Olá, Ana' })).toBeTruthy();
  expect(api.post).toHaveBeenNthCalledWith(3, '/login', {
    email_usuario: 'ana@example.com',
    senha_usuario: 'segredo-local',
  });
});
