import React, { useState } from 'react';
import { api } from '../api';
import type { Product, WorkspaceData } from '../types';
import { money } from '../utils';
import { Chip, KpiCard } from '../components/Charts';
import { Icon } from '../components/Icons';

const CAT_OPTIONS = ['POS Software', 'ERP Suite', 'Retail Software', 'Mobile App', 'Web Platform', 'Custom Software'];
const CAT_COLOR: Record<string, string> = {
  'POS Software': '#0a84ff',
  'ERP Suite': '#5856d6',
  'Retail Software': '#34c759',
  'Mobile App': '#ff2d55',
  'Web Platform': '#30b0c7',
  'Custom Software': '#ff9f0a',
};
const STATUS_COLOR: Record<string, string> = {
  Active: '#34c759',
  Draft: '#8e8e93',
  Archived: '#ff9f0a',
};

export function getVideoEmbed(url: string): { kind: 'YouTube' | 'Google Drive' | 'Link'; embedUrl: string | null } {
  const raw = (url || '').trim();
  if (!raw) return { kind: 'Link', embedUrl: null };

  // YouTube (watch, youtu.be, shorts, embed)
  const yt = raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return { kind: 'YouTube', embedUrl: `https://www.youtube.com/embed/${yt[1]}` };

  // Google Drive (/file/d/ID/view or id=ID)
  const gd = raw.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/) || raw.match(/drive\.google\.com\/open\?id=([A-Za-z0-9_-]+)/);
  if (gd) return { kind: 'Google Drive', embedUrl: `https://drive.google.com/file/d/${gd[1]}/preview` };

  return { kind: 'Link', embedUrl: null };
}

export function buildShareText(p: Product, companyName: string, cur: string): string {
  const lines: string[] = [];
  lines.push(`*${p.name}* — ${companyName}`);
  if (p.tagline) lines.push(p.tagline);
  if (p.price > 0) lines.push(`\nStarting from: *${money(p.price, cur)}*`);
  if (p.description) lines.push(`\n${p.description}`);
  if (p.features.length > 0) {
    lines.push('\n*Key Features:*');
    p.features.forEach((f) => lines.push(`• ${f}`));
  }
  if (p.videoUrl) {
    lines.push(`\n*Demo Video:* ${p.videoUrl}`);
  }
  return lines.join('\n');
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ProductsView({
  data,
  sub,
  openEditorSignal,
  onClearEditorSignal,
  onRefresh,
  onToast,
}: {
  data: WorkspaceData;
  sub: string;
  openEditorSignal: boolean;
  onClearEditorSignal: () => void;
  onRefresh: (msg?: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const cur = data.settings.currencySymbol || 'Rs';
  const company = data.settings.companyName || 'ZarsTech';
  const products = data.products || [];

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [selected, setSelected] = useState<Product | null>(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);

  // Sync external "+ Product" header button
  if (openEditorSignal && !isNewModal && !editing) {
    onClearEditorSignal();
    setIsNewModal(true);
    setEditing({
      id: '',
      name: '',
      category: 'POS Software',
      price: 0,
      status: 'Active',
      tagline: '',
      description: '',
      features: [],
      images: [],
      videoUrl: '',
      createdDate: '',
    });
  }

  const filtered = products.filter(
    (p) =>
      (catFilter === 'all' || p.category === catFilter) &&
      (!search || `${p.name} ${p.tagline} ${p.category} ${p.description}`.toLowerCase().includes(search.toLowerCase()))
  );

  const shareWhatsApp = (p: Product) => {
    const text = buildShareText(p, company, cur);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const copyDetails = async (p: Product) => {
    const text = buildShareText(p, company, cur);
    try {
      await navigator.clipboard.writeText(text);
      onToast(`Copied ${p.name} details to clipboard`);
    } catch {
      onToast('Clipboard unavailable');
    }
  };

  const nativeShare = async (p: Product) => {
    const text = buildShareText(p, company, cur);
    if (navigator.share) {
      try {
        await navigator.share({ title: p.name, text, url: p.videoUrl || undefined });
        return;
      } catch {
        /* user cancelled */
      }
    } else {
      await copyDetails(p);
    }
  };

  const openDetail = (p: Product) => {
    setSelected(p);
    setActiveImgIdx(0);
  };

  const openEdit = (p: Product) => {
    setSelected(null);
    setIsNewModal(false);
    setEditing({ ...p, features: [...p.features], images: [...p.images] });
  };

  const categories = Array.from(new Set([...CAT_OPTIONS, ...products.map((p) => p.category)]));
  const activeCount = products.filter((p) => p.status === 'Active').length;
  const videoCount = products.filter((p) => !!p.videoUrl).length;
  const totalFeatures = products.reduce((s, p) => s + p.features.length, 0);

  return (
    <>
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <KpiCard label="Software products" value={String(products.length)} detail={`${activeCount} active in catalog`} color="#0a84ff" index={0} />
        <KpiCard label="With demo video" value={String(videoCount)} detail="YouTube & Google Drive" color="#ff2d55" index={1} />
        <KpiCard label="Total features" value={String(totalFeatures)} detail="Ready to share with clients" color="#34c759" index={2} />
        <KpiCard label="Categories" value={String(new Set(products.map((p) => p.category)).size)} detail="ZarsTech portfolio" color="#5856d6" index={3} />
      </div>

      <div className="toolbar">
        <input
          className="inp s"
          type="search"
          placeholder="Search software products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="sel" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <span className="sm muted">Click any product to inspect screenshots, watch demo video, or share on WhatsApp.</span>
      </div>

      {sub === 'list' ? (
        <div className="card rise" style={{ padding: 6 }}>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Software Product</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th className="num">Price</th>
                  <th>Media</th>
                  <th className="num">Share</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty">
                      No products found. Click "+ Product" to add your first software product.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => (
                    <tr key={p.id} className="click" onClick={() => openDetail(p)}>
                      <td>
                        <div className="row">
                          <img
                            src={p.images[0] || '/zarstech-logo.jpg'}
                            alt={p.name}
                            style={{ width: 42, height: 32, borderRadius: 7, objectFit: 'cover', border: '1px solid var(--line)', background: '#fff' }}
                          />
                          <div>
                            <div style={{ fontWeight: 600 }}>{p.name}</div>
                            <div className="sm muted">{p.tagline || p.description.slice(0, 60)}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Chip text={p.category} color={CAT_COLOR[p.category] || '#0a84ff'} />
                      </td>
                      <td>
                        <Chip text={p.status} color={STATUS_COLOR[p.status] || '#8e8e93'} />
                      </td>
                      <td className="num" style={{ fontWeight: 600 }}>
                        {p.price > 0 ? money(p.price, cur) : 'Custom'}
                      </td>
                      <td className="sm muted nowrap">
                        {p.images.length} img · {p.features.length} feat {p.videoUrl ? '· Video' : ''}
                      </td>
                      <td className="num" onClick={(e) => e.stopPropagation()}>
                        <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                          <button className="btn sm" onClick={() => shareWhatsApp(p)} title="Share on WhatsApp">
                            <Icon name="whatsapp" size={14} color="#28b14c" />
                            WhatsApp
                          </button>
                          <button className="btn sm" onClick={() => copyDetails(p)} title="Copy to clipboard">
                            <Icon name="copy" size={14} />
                            Copy
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid g3">
          {filtered.length === 0 ? (
            <div className="card empty rise" style={{ gridColumn: '1 / -1' }}>
              No software products yet. Click <b>+ Product</b> to showcase your software.
            </div>
          ) : (
            filtered.map((p, i) => {
              const vid = getVideoEmbed(p.videoUrl);
              return (
                <div
                  key={p.id}
                  className="card hov rise"
                  style={{ ['--i' as string]: i, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', cursor: 'pointer' }}
                  onClick={() => openDetail(p)}
                >
                  <div
                    style={{
                      height: 168,
                      background: 'var(--card2)',
                      position: 'relative',
                      borderBottom: '1px solid var(--line)',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={p.images[0] || '/zarstech-logo.jpg'}
                      alt={p.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', gap: 6 }}>
                      <span
                        style={{
                          background: 'rgba(20,20,22,0.72)',
                          backdropFilter: 'blur(12px)',
                          color: '#fff',
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '3px 9px',
                          borderRadius: 980,
                        }}
                      >
                        {p.category}
                      </span>
                    </div>
                    {p.videoUrl && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 10,
                          right: 10,
                          background: 'rgba(20,20,22,0.75)',
                          backdropFilter: 'blur(12px)',
                          color: '#fff',
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '3px 9px',
                          borderRadius: 980,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Icon name="video" size={12} />
                        {vid.kind}
                      </span>
                    )}
                  </div>

                  <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div className="row" style={{ alignItems: 'flex-start' }}>
                      <h3 style={{ margin: 0, fontSize: 17, flex: 1 }}>{p.name}</h3>
                      <Chip text={p.status} color={STATUS_COLOR[p.status] || '#8e8e93'} />
                    </div>
                    <p className="sm muted" style={{ margin: '6px 0 12px', lineHeight: 1.45 }}>
                      {p.tagline || p.description.slice(0, 95)}
                    </p>

                    <div className="row" style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                      <div>
                        <div className="sm muted">Starting price</div>
                        <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.015em' }}>
                          {p.price > 0 ? money(p.price, cur) : 'Custom'}
                        </div>
                      </div>
                      <span className="sp" />
                      <div className="row" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
                        <button className="btn sm" onClick={() => shareWhatsApp(p)} title="Share on WhatsApp">
                          <Icon name="whatsapp" size={14} color="#28b14c" />
                          WhatsApp
                        </button>
                        <button className="ib" onClick={() => copyDetails(p)} title="Copy to clipboard">
                          <Icon name="copy" size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Product Detail Slide-Over Drawer */}
      {selected && (
        <>
          <div className="scrim" onClick={() => setSelected(null)} />
          <aside className="drawer" style={{ width: 'min(540px, calc(100vw - 24px))' }} aria-label="Product details">
            <div className="dh">
              <Chip text={selected.category} color={CAT_COLOR[selected.category] || '#0a84ff'} />
              <Chip text={selected.status} color={STATUS_COLOR[selected.status] || '#8e8e93'} />
              <span className="sp" />
              <button className="btn sm" onClick={() => openEdit(selected)}>
                Edit
              </button>
              <button className="ib" onClick={() => setSelected(null)} aria-label="Close">
                <Icon name="x" size={14} />
              </button>
            </div>

            <h2 style={{ margin: '6px 0 4px', fontSize: 24, letterSpacing: '-0.02em' }}>{selected.name}</h2>
            {selected.tagline && (
              <p className="muted" style={{ margin: '0 0 10px', fontSize: 14 }}>
                {selected.tagline}
              </p>
            )}
            <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 14 }}>
              {selected.price > 0 ? money(selected.price, cur) : 'Custom Pricing'}
            </div>

            {/* Client Sharing Action Bar */}
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              <button
                className="btn pri"
                style={{ background: '#25D366', color: '#fff' }}
                onClick={() => shareWhatsApp(selected)}
              >
                <Icon name="whatsapp" size={16} />
                Share on WhatsApp
              </button>
              <button className="btn" onClick={() => copyDetails(selected)}>
                <Icon name="copy" size={15} />
                Copy details
              </button>
              <button className="btn" onClick={() => nativeShare(selected)}>
                <Icon name="share" size={15} />
                Share
              </button>
            </div>

            {/* Gallery */}
            {selected.images.length > 0 && (
              <div className="dsec">
                <b>Screenshots & Pictures ({selected.images.length})</b>
                <div
                  style={{
                    borderRadius: 12,
                    overflow: 'hidden',
                    border: '1px solid var(--line)',
                    background: '#fff',
                    marginBottom: 8,
                  }}
                >
                  <img
                    src={selected.images[activeImgIdx] || selected.images[0]}
                    alt={selected.name}
                    style={{ width: '100%', maxHeight: 260, objectFit: 'contain', display: 'block' }}
                  />
                </div>
                {selected.images.length > 1 && (
                  <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                    {selected.images.map((img, idx) => (
                      <img
                        key={idx}
                        src={img}
                        alt=""
                        onClick={() => setActiveImgIdx(idx)}
                        style={{
                          width: 64,
                          height: 48,
                          objectFit: 'cover',
                          borderRadius: 8,
                          cursor: 'pointer',
                          border: idx === activeImgIdx ? '2px solid var(--blue)' : '1px solid var(--line)',
                          opacity: idx === activeImgIdx ? 1 : 0.72,
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Demo Video (YouTube / Google Drive) */}
            {selected.videoUrl && (() => {
              const vid = getVideoEmbed(selected.videoUrl);
              return (
                <div className="dsec">
                  <div className="row" style={{ marginBottom: 8 }}>
                    <b style={{ margin: 0 }}>Demo Video ({vid.kind})</b>
                    <span className="sp" />
                    <a
                      href={selected.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-btn"
                    >
                      Open link ↗
                    </a>
                  </div>
                  {vid.embedUrl ? (
                    <div
                      style={{
                        position: 'relative',
                        paddingTop: '56.25%',
                        borderRadius: 12,
                        overflow: 'hidden',
                        border: '1px solid var(--line)',
                        background: '#000',
                      }}
                    >
                      <iframe
                        src={vid.embedUrl}
                        title={`${selected.name} Demo`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                      />
                    </div>
                  ) : (
                    <a
                      href={selected.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn"
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      <Icon name="video" size={16} />
                      Watch Demo Video ↗
                    </a>
                  )}
                </div>
              );
            })()}

            {/* Description */}
            {selected.description && (
              <div className="dsec">
                <b>Overview</b>
                <p style={{ margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{selected.description}</p>
              </div>
            )}

            {/* Features */}
            {selected.features.length > 0 && (
              <div className="dsec">
                <b>Key Features ({selected.features.length})</b>
                <div style={{ display: 'grid', gap: 7 }}>
                  {selected.features.map((feat, idx) => (
                    <div key={idx} className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                      <span style={{ color: 'var(--green)', fontWeight: 700 }}>✓</span>
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </>
      )}

      {/* Add / Edit Product Sheet */}
      {editing && (
        <ProductEditorSheet
          product={editing}
          isNew={isNewModal}
          cur={cur}
          onClose={() => {
            setEditing(null);
            setIsNewModal(false);
          }}
          onSaved={async (msg) => {
            setEditing(null);
            setIsNewModal(false);
            await onRefresh(msg);
          }}
          onError={onToast}
        />
      )}
    </>
  );
}

function ProductEditorSheet({
  product,
  isNew,
  cur,
  onClose,
  onSaved,
  onError,
}: {
  product: Product;
  isNew: boolean;
  cur: string;
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(product.name);
  const [category, setCategory] = useState(product.category || 'POS Software');
  const [price, setPrice] = useState(product.price);
  const [status, setStatus] = useState<Product['status']>(product.status || 'Active');
  const [tagline, setTagline] = useState(product.tagline);
  const [description, setDescription] = useState(product.description);
  const [featuresText, setFeaturesText] = useState(product.features.join('\n'));
  const [images, setImages] = useState<string[]>(product.images);
  const [imgUrlInput, setImgUrlInput] = useState('');
  const [videoUrl, setVideoUrl] = useState(product.videoUrl);
  const [saving, setSaving] = useState(false);

  const vidInfo = getVideoEmbed(videoUrl);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      const encoded = await Promise.all(files.map(compressImageFile));
      setImages((prev) => [...prev, ...encoded]);
    } catch {
      onError('Could not read one of the selected images.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return onError('Product name is required.');
    setSaving(true);
    try {
      const payload: Product = {
        ...product,
        name: name.trim(),
        category,
        price: Number(price) || 0,
        status,
        tagline: tagline.trim(),
        description: description.trim(),
        features: featuresText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        images,
        videoUrl: videoUrl.trim(),
      };
      if (isNew) {
        await api.createProduct(payload);
        await onSaved('Product added');
      } else {
        await api.updateProduct(product.id, payload);
        await onSaved('Product saved');
      }
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheetw">
        <form className="sheet" style={{ width: 'min(640px, 100%)' }} onSubmit={handleSubmit}>
          <h3>{isNew ? 'Add software product' : `Edit ${product.name}`}</h3>
          <div className="fgrid">
            <label className="full">
              Software Name
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Zar's Restaurant POS" required />
            </label>
            <label>
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CAT_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Starting Price ({cur})
              <input type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value) || 0)} />
            </label>
            <label>
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value as Product['status'])}>
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Archived">Archived</option>
              </select>
            </label>
            <label>
              Demo Video Link (YouTube or Google Drive)
              <input
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://youtube.com/... or https://drive.google.com/..."
              />
              {videoUrl.trim() && (
                <span className="sm" style={{ color: vidInfo.embedUrl ? 'var(--green)' : 'var(--sub)' }}>
                  {vidInfo.embedUrl ? `✓ ${vidInfo.kind} embed ready` : 'External video link'}
                </span>
              )}
            </label>
            <label className="full">
              Short Tagline
              <input
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="One-line pitch for clients"
              />
            </label>
            <label className="full">
              Full Details / Description
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe how this software solves the client's problem..."
              />
            </label>
            <label className="full">
              Key Features (one per line)
              <textarea
                rows={4}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                placeholder={'Instant KOT kitchen printing\nOffline-first desktop + mobile sync\nReal-time owner profit dashboard'}
              />
            </label>

            <div className="full">
              <div className="sm muted" style={{ fontWeight: 500, marginBottom: 6 }}>
                Screenshots & Pictures ({images.length})
              </div>
              <div className="row" style={{ gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <label className="btn sm" style={{ cursor: 'pointer', display: 'inline-flex', width: 'auto' }}>
                  ＋ Upload images
                  <input type="file" accept="image/*" multiple onChange={handleFiles} style={{ display: 'none' }} />
                </label>
                <input
                  style={{ flex: 1, minWidth: 180 }}
                  placeholder="Or paste image URL and click Add"
                  value={imgUrlInput}
                  onChange={(e) => setImgUrlInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    if (!imgUrlInput.trim()) return;
                    setImages((prev) => [...prev, imgUrlInput.trim()]);
                    setImgUrlInput('');
                  }}
                >
                  Add URL
                </button>
              </div>
              {images.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {images.map((src, idx) => (
                    <div key={idx} style={{ position: 'relative' }}>
                      <img
                        src={src}
                        alt=""
                        style={{
                          width: 78,
                          height: 58,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: '1px solid var(--line)',
                          background: '#fff',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          border: 0,
                          background: 'var(--red)',
                          color: '#fff',
                          fontSize: 11,
                          cursor: 'pointer',
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="sheet-act">
            {!isNew && (
              <button
                type="button"
                className="btn danger"
                onClick={async () => {
                  await api.deleteProduct(product.id);
                  await onSaved('Product deleted');
                }}
              >
                Delete
              </button>
            )}
            <span className="sp" />
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button className="btn pri" disabled={saving}>
              {saving ? 'Saving...' : isNew ? 'Add product' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
