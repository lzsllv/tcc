import { Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { ChartBar, ChartLineUp, Coins, MagicWand, Package, Tag } from '@phosphor-icons/react';
import Navbar from '../../components/layout/Navbar';
import { useApp } from '../../context/AppContext.js';
import { fetchBackendProducts } from '../../services/products.js';
import { legacyProductIdFromOfferId } from '../../features/offers/domain/legacyProducts.js';
import { calculateUnitProductionCostCents } from '../../features/reports/domain/unitProductionCost.js';
import '../../features/reports/styles/Dashboard.css';

export default function Dashboard() {
  const {
    usuarioLogado, produtos, workspace, workspaceError, workspaceStatus,
    totalCustosFixos, calcularPrecoSugerido,
    configuracoes, podeCarregarDemo, carregarDemo,
  } = useApp();
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoFeedback, setDemoFeedback] = useState(null);
  const [produtosServidor, setProdutosServidor] = useState([]);
  const [statusProdutosServidor, setStatusProdutosServidor] = useState('loading');
  const [erroProdutosServidor, setErroProdutosServidor] = useState('');
  const linkedLegacyProductIds = useMemo(() => new Set((workspace?.offers ?? [])
    .map(offer => legacyProductIdFromOfferId(offer.id))
    .filter(Boolean)), [workspace]);

  useEffect(() => {
    const controller = new AbortController();
    fetchBackendProducts({ signal: controller.signal })
      .then(items => {
        setProdutosServidor(items.filter(product => Number(product.ativo ?? 1) !== 0
          && !linkedLegacyProductIds.has(String(product.id_produto))));
        setStatusProdutosServidor('ready');
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        setErroProdutosServidor(error.message || 'Não foi possível carregar os produtos do servidor.');
        setStatusProdutosServidor('error');
      });

    return () => controller.abort();
  }, [linkedLegacyProductIds]);

  const totalCustos = totalCustosFixos();
  const produtosVisiveis = [
    ...produtos.map(product => ({ source: 'workspace', item: product })),
    ...produtosServidor.map(product => ({ source: 'server', item: product })),
  ];
  const precos = [
    ...produtos.map(calcularPrecoSugerido),
    ...produtosServidor.map(product => {
      if (product.preco_minimo == null) return null;
      const price = Number(product.preco_minimo);
      return Number.isFinite(price) ? price : null;
    }),
  ];
  const precoMedio = precos.some(price => price === null) ? null
    : precos.length ? precos.reduce((total, price) => total + price, 0) / precos.length : 0;

  function fmt(v) {
    const value = Number(v);
    if (v === null || !Number.isFinite(value)) return 'Indisponível';
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function unitProductionCost(item, source) {
    const cents = calculateUnitProductionCostCents({
      product: item,
      source,
      workspace,
      settings: configuracoes,
    });
    return cents === null ? null : cents / 100;
  }

  const nome = usuarioLogado?.nome?.split(' ')[0];
  const kpis = [
    { Icon: Package, label: 'Produtos cadastrados', valor: produtosVisiveis.length },
    { Icon: Coins, label: 'Total de custos fixos', valor: fmt(totalCustos), destaque: true },
    { Icon: Tag, label: 'Preço médio de referência', valor: fmt(precoMedio), destaque: true },
    { Icon: ChartLineUp, label: 'Margem de lucro', valor: `${configuracoes.margemLucro}%` },
  ];
  const acoes = [
    { to: '/produtos', Icon: Package, titulo: 'Produtos', desc: 'Cadastrar ou editar produtos' },
    { to: '/custos-fixos', Icon: Coins, titulo: 'Custos fixos', desc: 'Gerenciar despesas mensais' },
    { to: '/simulacao', Icon: ChartLineUp, titulo: 'Simulação', desc: 'Comparar cenários de preço' },
    { to: '/relatorio', Icon: ChartBar, titulo: 'Relatório', desc: 'Ver a projeção do mês' },
  ];

  async function handleCarregarDemo() {
    if (demoLoading) return;
    setDemoLoading(true);
    setDemoFeedback(null);
    try {
      await carregarDemo();
      setDemoFeedback({ type: 'sucesso', message: 'Conta demonstrativa carregada com sucesso.' });
    } catch {
      setDemoFeedback({ type: 'erro', message: 'Não foi possível carregar a conta demonstrativa. Tente novamente.' });
    } finally {
      setDemoLoading(false);
    }
  }

  const exibirAcaoDemo = (podeCarregarDemo || demoLoading) && demoFeedback?.type !== 'sucesso';

  return (
    <div>
      <Navbar />
      <main className="dashboard-container">
        <div className="dashboard-welcome">
          <div>
            <p className="dashboard-contexto">Visão geral</p>
            <h1>Olá, {nome}</h1>
            <p>Acompanhe os principais números do seu negócio.</p>
          </div>
          <div className="dashboard-welcome-acoes">
            <Link to="/produtos" className="dashboard-novo-produto"><Package size={18} /> Novo produto</Link>
            {exibirAcaoDemo && (
              <button type="button" className="btn-secondary dashboard-demo-btn" onClick={handleCarregarDemo} disabled={demoLoading} aria-busy={demoLoading}>
                <MagicWand size={18} weight="duotone" />
                {demoLoading ? 'Carregando demonstração...' : 'Carregar conta demonstrativa'}
              </button>
            )}
          </div>
        </div>

        {workspaceError && <div className="alerta-erro" role="alert">Não foi possível carregar os dados do backend: {workspaceError}</div>}
        {workspaceStatus === 'loading' && <div className="alerta-aviso" role="status">Carregando dados do backend...</div>}
        {statusProdutosServidor === 'loading' && <div className="alerta-aviso" role="status">Carregando produtos do servidor...</div>}
        {statusProdutosServidor === 'error' && <div className="alerta-erro" role="alert">Não foi possível carregar os produtos do servidor: {erroProdutosServidor}</div>}

        {demoFeedback && (
          <p className={`dashboard-demo-feedback alerta-${demoFeedback.type}`} role={demoFeedback.type === 'erro' ? 'alert' : 'status'}>
            {demoFeedback.message}
          </p>
        )}

        <section className="dashboard-kpis" aria-label="Indicadores do negócio">
          {kpis.map(({ Icon, label, valor, destaque }) => (
            <article className="kpi-card" key={label}>
              <span className="kpi-icone"><Icon size={21} weight="duotone" /></span>
              <p className="kpi-label">{label}</p>
              <p className={`kpi-valor ${destaque ? 'verde' : ''}`}>{valor}</p>
            </article>
          ))}
        </section>

        <section className="dashboard-layout">
          <div className="card dashboard-acoes-card">
            <h2 className="secao-titulo">Acessos rápidos</h2>
            <div className="acoes-rapidas">
              {acoes.map(({ to, Icon, titulo, desc }) => (
                <Link to={to} className="acao-card" key={to}>
                  <span className="acao-card-icone"><Icon size={22} /></span>
                  <span><strong className="acao-card-titulo">{titulo}</strong><small className="acao-card-desc">{desc}</small></span>
                </Link>
              ))}
            </div>
          </div>

          <div className="card dashboard-produtos">
            <h2 className="secao-titulo">Seus produtos</h2>
            {produtosVisiveis.length === 0 ? (
              <div className="estado-vazio">
                <span className="estado-vazio-icone"><Package size={32} /></span>
                <p>Nenhum produto cadastrado ainda.</p>
                <Link to="/produtos" className="btn-primary btn-estado-vazio">Cadastrar produto</Link>
              </div>
            ) : (
              <div className="tabela-wrapper">
                <table className="tabela">
                  <thead><tr><th>Produto</th><th>Categoria</th><th>Custo unitário de produção</th><th>Preço de referência</th></tr></thead>
                  <tbody>
                    {produtosVisiveis.map(({ source, item }) => (
                      <tr key={`${source}-${source === 'server' ? item.id_produto : item.id}`}>
                        <td className="tabela-nome-produto">{item.nome}</td>
                        <td><span className="badge">{source === 'server' ? item.tipo || 'Sem categoria' : item.categoria}</span></td>
                        <td>{fmt(unitProductionCost(item, source))}</td>
                        <td className="preco-sugerido">{fmt(source === 'server'
                          ? item.preco_minimo == null ? null : Number(item.preco_minimo)
                          : calcularPrecoSugerido(item))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
