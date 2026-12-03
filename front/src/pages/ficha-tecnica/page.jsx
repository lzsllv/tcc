import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ImageSquare } from '@phosphor-icons/react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import { useApp } from '../../context/AppContext.js';
import { fetchBackendProducts, updateBackendProduct } from '../../services/products.js';
import { createOffer, updateOffer } from '../../features/offers/services/offers.js';
import { createIngredient } from '../../features/ingredients/services/ingredients.js';
import { calculateOfferVariableCost } from '../../features/offers/domain/offers.js';
import { legacyCostIngredientId, legacyProductOfferId } from '../../features/offers/domain/legacyProducts.js';
import { percentToBps } from '../../features/pricing/domain/money.js';
import { OfferCompositionSection } from '../../features/offers/components/OfferCompositionSection.jsx';
import { OfferCostSummary } from '../../features/offers/components/OfferCostSummary.jsx';
import { OfferIdentificationSection } from '../../features/offers/components/OfferIdentificationSection.jsx';
import { OfferProductionSection } from '../../features/offers/components/OfferProductionSection.jsx';
import { EMPTY_OFFER_FORM, formToOfferInput, numberFromInput, offerToForm } from '../../features/offers/forms/offerForm.js';
import '../../styles/Pagina.css';
import '../../features/offers/styles/FichaTecnica.css';

export default function FichaTecnica() {
  const { id } = useParams();
  const app = useApp();
  const loading = app.workspaceStatus === 'loading' || app.workspaceStatus === 'idle';
  const existing = app.workspace?.offers?.find(offer => offer.id === id);
  const linkedOfferId = /^\d+$/.test(id ?? '') ? legacyProductOfferId(id) : null;
  const linkedOffer = app.workspace?.offers?.find(offer => offer.id === linkedOfferId);
  const [backendLookup, setBackendLookup] = useState(null);

  useEffect(() => {
    if (!id || existing || loading) return undefined;

    let active = true;
    fetchBackendProducts()
      .then(products => {
        if (!active) return;
        const product = products.find(item => String(item.id_produto) === id);
        setBackendLookup({ id, product, error: '' });
      })
      .catch(error => {
        if (active) setBackendLookup({ id, product: null, error: error.message || 'Não foi possível carregar o produto.' });
      });

    return () => { active = false; };
  }, [id, existing, loading]);

  if (loading) return <div><Navbar /><main className="pagina-container"><div className="card estado-vazio"><p>Carregando ficha técnica...</p></div></main></div>;
  const editorKey = id ? `${id}:${existing?.updatedAt ?? 'server'}` : 'new';
  if (existing) return <FichaTecnicaEditor key={editorKey} editingId={id} existing={existing} app={app} />;
  if (!id) return <FichaTecnicaEditor key={editorKey} editingId={id} existing={existing} app={app} />;
  if (backendLookup?.id !== id) return <div><Navbar /><main className="pagina-container"><div className="card estado-vazio"><p>Carregando produto...</p></div></main></div>;
  if (backendLookup.error) return <div><Navbar /><main className="pagina-container"><div className="alerta-erro" role="alert">{backendLookup.error}</div><Link className="btn-primary btn-estado-vazio" to="/produtos">Voltar aos produtos</Link></main></div>;
  if (!backendLookup.product) return <div><Navbar /><main className="pagina-container"><div className="card estado-vazio"><p>Produto não encontrado.</p><Link className="btn-primary btn-estado-vazio" to="/produtos">Voltar aos produtos</Link></div></main></div>;
  return <BackendProductEditor key={id} product={backendLookup.product} app={app} linkedOffer={linkedOffer} />;
}

function BackendProductEditor({ product, app, linkedOffer }) {
  const navigate = useNavigate();
  const { workspace } = app;
  const offerId = legacyProductOfferId(product.id_produto);
  const legacyIngredientId = legacyCostIngredientId(product.id_produto);
  const [form, setForm] = useState(() => ({
    ...(linkedOffer ? offerToForm(linkedOffer) : {
      ...EMPTY_OFFER_FORM,
      name: product.nome ?? '',
      category: product.tipo ?? '',
      batchTimeMinutes: String(Number(product.tempo_producao || 0) * 60),
      components: [{
        localId: legacyIngredientId,
        ingredientId: legacyIngredientId,
        quantity: '1',
        unit: 'un',
        waste: '0',
      }],
    }),
    descricao: product.descricao ?? '',
  }));
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const imagePreviewUrl = useRef('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const legacyIngredient = useMemo(() => workspace?.ingredients?.find(item => item.id === legacyIngredientId) ?? ({
    id: legacyIngredientId,
    name: `Custo direto anterior - ${product.nome}`,
    category: 'other',
    purchasePriceCents: Math.round(Number(product.custo_direto || 0) * 100),
    purchaseQuantity: 1,
    purchaseUnit: 'un',
    active: true,
  }), [workspace, legacyIngredientId, product.custo_direto, product.nome]);
  const ingredientsById = useMemo(() => ({
    ...Object.fromEntries((workspace?.ingredients ?? []).map(item => [item.id, item])),
    [legacyIngredientId]: legacyIngredient,
  }), [workspace, legacyIngredientId, legacyIngredient]);
  const selectableIngredients = useMemo(() => {
    const selected = new Set(form.components.map(component => component.ingredientId));
    const available = (workspace?.ingredients ?? []).filter(item => item.active || selected.has(item.id));
    if (selected.has(legacyIngredientId) && !available.some(item => item.id === legacyIngredientId)) {
      available.push(legacyIngredient);
    }
    return available;
  }, [workspace, form.components, legacyIngredientId, legacyIngredient]);
  const preview = useMemo(() => {
    try {
      return calculateOfferVariableCost({
        batchYield: numberFromInput(form.batchYield),
        batchTimeMinutes: numberFromInput(form.batchTimeMinutes || 0),
        components: form.components
          .filter(component => component.ingredientId && numberFromInput(component.quantity) > 0)
          .map(component => ({
            ingredientId: component.ingredientId,
            quantity: numberFromInput(component.quantity),
            unit: component.unit,
            wasteBps: percentToBps(component.waste || 0),
          })),
      }, ingredientsById, workspace?.settings?.laborHourCents ?? 0);
    } catch {
      return null;
    }
  }, [form, ingredientsById, workspace]);

  useEffect(() => () => {
    if (imagePreviewUrl.current) URL.revokeObjectURL(imagePreviewUrl.current);
  }, []);

  function change(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  function chooseImage(file) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setMessage('Escolha uma imagem PNG, JPEG ou WebP.');
      return;
    }
    if (file.size > 400 * 1024) {
      setMessage('A imagem deve ter no máximo 400 KB.');
      return;
    }

    if (imagePreviewUrl.current) URL.revokeObjectURL(imagePreviewUrl.current);
    imagePreviewUrl.current = URL.createObjectURL(file);
    setImagePreview(imagePreviewUrl.current);
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setMessage('Não foi possível carregar a foto selecionada.');
        return;
      }
      change('image', reader.result);
      setMessage('');
    };
    reader.onerror = () => setMessage('Não foi possível ler a foto selecionada.');
    reader.readAsDataURL(file);
  }

  function addComponent() {
    const ingredient = selectableIngredients.find(item => item.active && !form.components.some(component => component.ingredientId === item.id));
    if (!ingredient) {
      setMessage('Cadastre ou disponibilize outro insumo antes de adicionar um item.');
      return;
    }
    setMessage('');
    setForm(current => ({
      ...current,
      components: [...current.components, {
        localId: crypto.randomUUID(),
        ingredientId: ingredient.id,
        quantity: '',
        unit: ingredient.purchaseUnit,
        waste: '0',
      }],
    }));
  }

  function updateComponent(index, field, value) {
    setForm(current => ({
      ...current,
      components: current.components.map((component, position) => {
        if (position !== index) return component;
        if (field === 'ingredientId') return { ...component, ingredientId: value, unit: ingredientsById[value].purchaseUnit };
        return { ...component, [field]: value };
      }),
    }));
  }

  function removeComponent(index) {
    setForm(current => ({ ...current, components: current.components.filter((_, position) => position !== index) }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const offerInput = formToOfferInput(form);
      await updateBackendProduct({
        ...product,
        nome: form.name,
        descricao: form.descricao,
        tipo: form.category,
        custo_direto: Number(product.custo_direto || 0),
        tempo_producao: numberFromInput(form.batchTimeMinutes || 0) / 60,
        preco_minimo: product.preco_minimo == null ? null : Number(product.preco_minimo),
      }, imageFile);
      await app.atualizarWorkspace(current => {
        let next = current;
        const includesLegacyCost = offerInput.components.some(component => component.ingredientId === legacyIngredientId);
        if (includesLegacyCost && !next.ingredients.some(item => item.id === legacyIngredientId)) {
          next = createIngredient(next, {
            name: `Custo direto anterior - ${product.nome}`,
            category: 'other',
            purchasePriceCents: Math.round(Number(product.custo_direto || 0) * 100),
            purchaseQuantity: 1,
            purchaseUnit: 'un',
          }, { id: legacyIngredientId });
        }
        return linkedOffer
          ? updateOffer(next, linkedOffer.id, offerInput)
          : createOffer(next, offerInput, { id: offerId });
      });
      navigate('/produtos', { replace: true, state: { saved: true, savedMessage: 'Produto atualizado com sucesso.' } });
    } catch (error) {
      setMessage(error.message || 'Não foi possível atualizar o produto.');
    } finally {
      setSaving(false);
    }
  }

  return <div>
    <Navbar />
    <main className="pagina-container ficha-container">
      <div className="pagina-cabecalho ficha-cabecalho"><div><Link to="/produtos" className="ficha-voltar"><ArrowLeft size={16} /> Produtos e serviços</Link><h1 className="pagina-titulo">Editar produto</h1><p className="pagina-subtitulo">Atualize os dados do produto e monte sua ficha técnica com insumos.</p></div></div>
      {message && <div className="alerta-erro" role="alert">{message}</div>}
      <form className="ficha-layout" onSubmit={submit}>
        <div className="ficha-secoes">
          <section className="card ficha-secao">
            <div className="ficha-secao-cabecalho"><span>01</span><div><h2>Identificação</h2><p>Defina o nome, a categoria e a foto do produto.</p></div></div>
            <div className="form-grid">
              <div className="campo-grupo"><label className="input-label" htmlFor="backend-product-name">Nome</label><input id="backend-product-name" className="input-field" value={form.name} onChange={event => change('name', event.target.value)} maxLength={120} required /></div>
              <div className="campo-grupo"><label className="input-label" htmlFor="backend-product-category">Categoria</label><input id="backend-product-category" className="input-field" value={form.category} onChange={event => change('category', event.target.value)} maxLength={50} required /></div>
            </div>
            <div className="campo-grupo ficha-foto"><label className="input-label" htmlFor="backend-product-image">Foto do produto</label>
              {(imagePreview || product.imagem) ? <div className="ficha-foto-preview"><img src={imagePreview || product.imagem} alt={imagePreview ? 'Prévia da nova foto' : `Foto atual de ${product.nome}`} /><span>{imageFile?.name || 'Foto atual'}</span></div> : <label className="ficha-foto-upload" htmlFor="backend-product-image"><ImageSquare size={24} /><span>Escolher uma foto</span><small>PNG, JPEG ou WebP, até 400 KB</small></label>}
              <input id="backend-product-image" className="ficha-foto-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={event => { chooseImage(event.target.files?.[0]); event.target.value = ''; }} />
              {(imagePreview || product.imagem) && <label className="ficha-foto-upload" htmlFor="backend-product-image"><ImageSquare size={20} /><span>Trocar foto</span><small>PNG, JPEG ou WebP, até 400 KB</small></label>}
            </div>
            <div className="campo-grupo"><label className="input-label" htmlFor="backend-product-description">Descrição</label><textarea id="backend-product-description" className="input-field" value={form.descricao} onChange={event => change('descricao', event.target.value)} maxLength={255} /></div>
          </section>
          {!linkedOffer && <p className="input-hint">O custo direto atual será preservado como um insumo inicial. Você pode ajustar esse valor, removê-lo ou complementar a composição com outros insumos.</p>}
          <OfferCompositionSection form={form} ingredientsById={ingredientsById} selectableIngredients={selectableIngredients} onAdd={addComponent} onUpdate={updateComponent} onRemove={removeComponent} />
          <OfferProductionSection form={form} onChange={change} />
        </div>
        <OfferCostSummary form={form} preview={preview} saving={saving} editing />
      </form>
    </main>
  </div>;
}

function FichaTecnicaEditor({ editingId: id, existing, app }) {
  const navigate = useNavigate();
  const { workspace, workspaceStatus, workspaceError, atualizarWorkspace } = app;
  const [form, setForm] = useState(() => existing ? offerToForm(existing) : EMPTY_OFFER_FORM);
  const [message, setMessage] = useState('');
  const ingredientsById = useMemo(() => Object.fromEntries((workspace?.ingredients ?? []).map(item => [item.id, item])), [workspace]);
  const selectableIngredients = useMemo(() => {
    const selected = new Set(form.components.map(component => component.ingredientId));
    return (workspace?.ingredients ?? []).filter(item => item.active || selected.has(item.id));
  }, [workspace, form.components]);
  const preview = useMemo(() => {
    if (!workspace) return null;
    try {
      return calculateOfferVariableCost({
        batchYield: form.kind === 'service' ? 1 : numberFromInput(form.batchYield),
        batchTimeMinutes: numberFromInput(form.batchTimeMinutes || 0),
        components: form.components
          .filter(component => component.ingredientId && numberFromInput(component.quantity) > 0)
          .map(component => ({
            ingredientId: component.ingredientId,
            quantity: numberFromInput(component.quantity),
            unit: component.unit,
            wasteBps: percentToBps(component.waste || 0),
          })),
      }, ingredientsById, workspace.settings.laborHourCents);
    } catch {
      return null;
    }
  }, [form, ingredientsById, workspace]);

  function change(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  function changeImage(file) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setMessage('Escolha uma imagem PNG, JPEG ou WebP.');
      return;
    }
    if (file.size > 400 * 1024) {
      setMessage('A foto deve ter no máximo 400 KB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setMessage('Não foi possível carregar a foto selecionada.');
        return;
      }
      setMessage('');
      change('image', reader.result);
    };
    reader.onerror = () => setMessage('Não foi possível ler a foto selecionada.');
    reader.readAsDataURL(file);
  }

  function changeIdentification(field, value) {
    if (field === 'imageFile') {
      changeImage(value);
      return;
    }
    change(field, value);
  }

  function changeKind(kind) {
    setForm(current => ({ ...current, kind, batchYield: kind === 'service' ? '1' : current.batchYield }));
  }

  function addComponent() {
    const ingredient = selectableIngredients.find(item => item.active && !form.components.some(component => component.ingredientId === item.id));
    if (!ingredient) {
      setMessage('Cadastre ou disponibilize outro insumo antes de adicionar um item.');
      return;
    }
    setMessage('');
    setForm(current => ({
      ...current,
      components: [...current.components, { localId: crypto.randomUUID(), ingredientId: ingredient.id, quantity: '', unit: ingredient.purchaseUnit, waste: '0' }],
    }));
  }

  function updateComponent(index, field, value) {
    setForm(current => ({
      ...current,
      components: current.components.map((component, position) => {
        if (position !== index) return component;
        if (field === 'ingredientId') return { ...component, ingredientId: value, unit: ingredientsById[value].purchaseUnit };
        return { ...component, [field]: value };
      }),
    }));
  }

  function removeComponent(index) {
    setForm(current => ({ ...current, components: current.components.filter((_, position) => position !== index) }));
  }

  async function submit(event) {
    event.preventDefault();
    setMessage('');
    try {
      const payload = formToOfferInput(form);
      await atualizarWorkspace(current => id ? updateOffer(current, id, payload) : createOffer(current, payload));
      navigate('/produtos', { replace: true, state: { saved: true } });
    } catch (error) {
      setMessage(error.message);
    }
  }

  return <div>
    <Navbar />
    <main className="pagina-container ficha-container">
      <div className="pagina-cabecalho ficha-cabecalho"><div><Link to="/produtos" className="ficha-voltar"><ArrowLeft size={16} /> Produtos e serviços</Link><h1 className="pagina-titulo">{id ? 'Editar ficha técnica' : 'Nova ficha técnica'}</h1><p className="pagina-subtitulo">Monte a composição e acompanhe o custo por unidade em tempo real.</p></div></div>
      {workspaceError && <div className="alerta-erro">Não foi possível acessar seus dados: {workspaceError}</div>}
      {message && <div className="alerta-erro">{message}</div>}
      <form onSubmit={submit} className="ficha-layout">
        <div className="ficha-secoes">
          <OfferIdentificationSection form={form} onChange={changeIdentification} onKindChange={changeKind} />
          <OfferCompositionSection form={form} ingredientsById={ingredientsById} selectableIngredients={selectableIngredients} onAdd={addComponent} onUpdate={updateComponent} onRemove={removeComponent} />
          <OfferProductionSection form={form} onChange={change} />
        </div>
        <OfferCostSummary form={form} preview={preview} saving={workspaceStatus === 'saving'} editing={Boolean(id)} />
      </form>
    </main>
  </div>;
}
