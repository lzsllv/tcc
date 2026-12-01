import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Megaphone, Sparkle } from '@phosphor-icons/react';
import './SponsorBanner.css';

const INSTITUTIONAL_CAMPAIGN = {
  badgeLabel: 'Publicidade',
  sponsorName: 'Espaço para patrocinadores',
  title: 'Anuncie sua marca no Precifique',
  description: 'Conecte sua empresa a pessoas que buscam soluções para comparar preços e tomar melhores decisões.',
  ctaLabel: 'Seja um patrocinador',
};

/**
 * Reusable horizontal sponsor/advertising banner for the Landing Page.
 * Renders the institutional state when `campaign` is omitted or null.
 *
 * @param {Object} props
 * @param {Object|null} [props.campaign] Optional active sponsor campaign data.
 * @param {string} [props.campaign.badgeLabel] Discrete label such as "Patrocinado" or "Publicidade".
 * @param {string} [props.campaign.sponsorName] Sponsor company or brand name.
 * @param {string} [props.campaign.logoUrl] Optional URL for the sponsor logo.
 * @param {string} [props.campaign.logoAlt] Optional alt text for the sponsor logo.
 * @param {string} [props.campaign.imageUrl] Optional URL for promotional artwork.
 * @param {string} [props.campaign.imageAlt] Optional alt text for promotional artwork.
 * @param {string} [props.campaign.title] Main headline of the banner.
 * @param {string} [props.campaign.description] Short commercial copy.
 * @param {string} [props.campaign.ctaLabel] Action button/link label.
 * @param {string} [props.campaign.ctaHref] Destination URL for the sponsor link.
 * @param {boolean} [props.campaign.isExternal] Whether the link opens in a new tab.
 */
export default function SponsorBanner({ campaign = null }) {
  const [mostrarAviso, setMostrarAviso] = useState(false);

  const isSponsored = Boolean(campaign);
  const data = campaign
    ? {
      badgeLabel: campaign.badgeLabel || 'Patrocinado',
      sponsorName: campaign.sponsorName || '',
      logoUrl: campaign.logoUrl || '',
      logoAlt: campaign.logoAlt || (campaign.sponsorName ? `Logotipo de ${campaign.sponsorName}` : 'Logotipo do patrocinador'),
      imageUrl: campaign.imageUrl || '',
      imageAlt: campaign.imageAlt || campaign.title || 'Imagem publicitária do patrocinador',
      title: campaign.title || '',
      description: campaign.description || '',
      ctaLabel: campaign.ctaLabel || 'Conhecer solução',
      ctaHref: campaign.ctaHref || '',
      isExternal: campaign.isExternal ?? Boolean(campaign.ctaHref),
    }
    : INSTITUTIONAL_CAMPAIGN;

  return (
    <section className="lp-sponsor-section" aria-label={data.badgeLabel}>
      <div className="lp-sponsor-inner">
        <article className={`lp-sponsor-card ${isSponsored ? 'is-sponsored' : 'is-institutional'}`}>
          <div className="lp-sponsor-content">
            <div className="lp-sponsor-meta">
              <span className="lp-sponsor-badge">{data.badgeLabel}</span>
              {(data.logoUrl || data.sponsorName) && (
                <div className="lp-sponsor-brand">
                  {data.logoUrl && (
                    <img
                      src={data.logoUrl}
                      alt={data.logoAlt}
                      className="lp-sponsor-logo"
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                  {data.sponsorName && <span className="lp-sponsor-name">{data.sponsorName}</span>}
                </div>
              )}
            </div>

            <h2 className="lp-sponsor-title">{data.title}</h2>
            <p className="lp-sponsor-desc">{data.description}</p>

            <div className="lp-sponsor-actions">
              {data.ctaHref ? (
                <a
                  href={data.ctaHref}
                  className="lp-sponsor-cta"
                  target={data.isExternal ? '_blank' : undefined}
                  rel={data.isExternal ? 'noopener noreferrer sponsored' : 'sponsored'}
                >
                  {data.ctaLabel}
                  {data.isExternal ? <ArrowUpRight size={18} /> : <ArrowRight size={18} />}
                </a>
              ) : (
                <button
                  type="button"
                  className="lp-sponsor-cta"
                  aria-expanded={mostrarAviso}
                  onClick={() => setMostrarAviso(prev => !prev)}
                >
                  {data.ctaLabel}
                  <ArrowRight size={18} />
                </button>
              )}
            </div>

            {!data.ctaHref && mostrarAviso && (
              <p className="lp-sponsor-notice" role="status">
                Espaço exclusivo preparado para campanhas de empresas e marcas parceiras no Precifique.
              </p>
            )}
          </div>

          <div className="lp-sponsor-media">
            {data.imageUrl ? (
              <img
                src={data.imageUrl}
                alt={data.imageAlt}
                className="lp-sponsor-art"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="lp-sponsor-placeholder" aria-hidden="true">
                <div className="lp-sponsor-placeholder-top">
                  <span className="lp-sponsor-placeholder-icon">
                    <Megaphone size={22} weight="duotone" />
                  </span>
                  <span className="lp-sponsor-placeholder-tag">
                    <Sparkle size={13} weight="fill" /> Visibilidade na vitrine
                  </span>
                </div>
                <div className="lp-sponsor-placeholder-preview">
                  <span className="lp-sponsor-preview-logo">Logo da marca</span>
                  <div className="lp-sponsor-preview-lines">
                    <span />
                    <span />
                  </div>
                </div>
                <p className="lp-sponsor-placeholder-caption">
                  Formato horizontal para destaque de produtos, serviços e ofertas.
                </p>
              </div>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
