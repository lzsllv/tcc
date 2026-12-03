import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { useApp } from '../../context/AppContext.js';
import { fetchBackendProducts } from '../../services/products.js';
import Dashboard from './page.jsx';

vi.mock('../../context/AppContext.js', () => ({ useApp: vi.fn() }));
vi.mock('../../services/products.js', () => ({ fetchBackendProducts: vi.fn() }));
vi.mock('../../components/layout/Navbar', () => ({ default: () => <nav>Navbar</nav> }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test('inclui produtos ativos do servidor na contagem e na lista do dashboard', async () => {
  useApp.mockReturnValue({
    usuarioLogado: { nome: 'Ana Silva' },
    produtos: [{ id: 'offer-1', nome: 'Brigadeiro', categoria: 'Doces' }],
    workspaceError: null,
    workspaceStatus: 'ready',
    totalCustosFixos: () => 0,
    calcularCustoTotal: () => 10,
    calcularPrecoSugerido: () => 15,
    configuracoes: { margemLucro: 20 },
    podeCarregarDemo: false,
    carregarDemo: vi.fn(),
  });
  fetchBackendProducts.mockResolvedValue([
    { id_produto: 12, nome: 'Bolo do servidor', tipo: 'Confeitaria', custo_direto: '35.00', preco_minimo: '50.00', ativo: 1 },
    { id_produto: 13, nome: 'Produto arquivado', tipo: 'Confeitaria', custo_direto: '10.00', preco_minimo: '20.00', ativo: 0 },
  ]);

  render(<MemoryRouter><Dashboard /></MemoryRouter>);

  await waitFor(() => expect(screen.getByText('Bolo do servidor')).toBeTruthy());
  expect(screen.getByText('Brigadeiro')).toBeTruthy();
  expect(screen.queryByText('Produto arquivado')).toBeNull();
  expect(screen.getByText('Produtos cadastrados').parentElement.textContent).toContain('2');
});

test('não conta duas vezes um produto do servidor já convertido em ficha técnica', async () => {
  const linkedOffer = {
    id: 'legacy-product-12',
    name: 'Bolo do servidor',
    category: 'Confeitaria',
    active: true,
  };
  useApp.mockReturnValue({
    usuarioLogado: { nome: 'Ana Silva' },
    produtos: [{ id: linkedOffer.id, nome: linkedOffer.name, categoria: linkedOffer.category }],
    workspace: { offers: [linkedOffer] },
    workspaceError: null,
    workspaceStatus: 'ready',
    totalCustosFixos: () => 0,
    calcularCustoTotal: () => 10,
    calcularPrecoSugerido: () => 15,
    configuracoes: { margemLucro: 20 },
    podeCarregarDemo: false,
    carregarDemo: vi.fn(),
  });
  fetchBackendProducts.mockResolvedValue([
    { id_produto: 12, nome: 'Bolo do servidor', tipo: 'Confeitaria', custo_direto: '35.00', preco_minimo: '50.00', ativo: 1 },
  ]);

  render(<MemoryRouter><Dashboard /></MemoryRouter>);

  await waitFor(() => expect(screen.getByText('Bolo do servidor')).toBeTruthy());
  expect(screen.getByText('Produtos cadastrados').parentElement.textContent).toContain('1');
  expect(screen.getAllByText('Bolo do servidor')).toHaveLength(1);
});

test('exibe o custo unitário do produto do servidor incluindo a mão de obra', async () => {
  useApp.mockReturnValue({
    usuarioLogado: { nome: 'Ana Silva' },
    produtos: [],
    workspace: { offers: [], ingredients: [], settings: { laborHourCents: 1000 } },
    workspaceError: null,
    workspaceStatus: 'ready',
    totalCustosFixos: () => 0,
    calcularPrecoSugerido: () => 15,
    configuracoes: { custoHora: 10, margemLucro: 20 },
    podeCarregarDemo: false,
    carregarDemo: vi.fn(),
  });
  fetchBackendProducts.mockResolvedValue([
    { id_produto: 24, nome: 'Bolo do servidor', tipo: 'Confeitaria', custo_direto: '20.00', tempo_producao: '1.5', preco_minimo: '50.00', ativo: 1 },
  ]);

  render(<MemoryRouter><Dashboard /></MemoryRouter>);

  expect(await screen.findByText('Bolo do servidor')).toBeTruthy();
  expect(screen.getByText('R$ 35,00')).toBeTruthy();
});
