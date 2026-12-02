import React, { useState } from 'react';
import { api } from '../api';
import type { Product, WorkspaceData } from '../types';
import { money } from '../utils';
import { Icon } from '../components/Icons';

const CAT_OPTIONS = ['POS Software', 'ERP Suite', 'Retail Software', 'Mobile App', 'Web Platform', 'Custom Software'];
const CAT_GLOW: Record<string, string> = {
  'POS Software': 'rgba(182, 106, 255, 0.55)',
  'ERP Suite': 'rgba(139, 53, 255, 0.55)',
  'Retail Software': 'rgba(124, 107, 255, 0.55)',
  'Mobile App': 'rgba(255, 45, 85, 0.45)',
  'Web Platform': 'rgba(48, 176, 199, 0.45)',
  'Custom Software': 'rgba(255, 159, 10, 0.45)',
};
const CAT_ACCENT: Record<string, string> = {
  'POS Software': '#B66AFF',
  'ERP Suite': '#8B35FF',
  'Retail Software': '#7C6BFF',
  'Mobile App': '#FF2D55',
  'Web Platform': '#30B0C7',
  'Custom Software': '#FF9F0A',
};

export function getVideoEmbed(url: string): { kind: 'YouTube' | 'Google Drive' | 'Link'; embedUrl: string | null } {
  const raw = (url || '').trim();
  if (!raw) return { kind: 'Link', embedUrl: null };
  const yt = raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return { kind: 'YouTube', embedUrl: `https://www.youtube.com/embed/${yt[1]}` };
  const gd =
    raw.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/) ||
    raw.match(/drive\.google\.com\/open\?id=([A-Za-z0-9_-]+)/);
  if (gd) return { kind: 'Google Drive', embedUrl: `https://drive.google.com/file/d/${gd[1]}/preview` };
  return { kind: 'Link', embedUrl: null };
}

export function buildShareText(
  p: Product,
  companyName: string,
  cur: string,
  opts?: { audience?: 'client' | 'partner'; includeVideo?: boolean; includeFeatures?: boolean }
): string {
  const audience = opts?.audience || 'client';
  const includeVideo = opts?.includeVideo !== false;
  const includeFeatures = opts?.includeFeatures !== false;
  const lines: string[] = [];
  if (audience === 'partner') {
    lines.push(`Hi! Sharing *${p.name}* from ${companyName} for your clients.`);
    if (p.tagline) lines.push(p.tagline);
    if (p.price > 0) lines.push(`List price: *${money(p.price, cur)}* — partner terms attached.`);
  } else {
    lines.push(`Hi! Here is *${p.name}* by ${companyName}.`);
    if (p.tagline) lines.push(p.tagline);
    if (p.price > 0) lines.push(`Starting from *${money(p.price, cur)}*.`);
  }
  if (includeFeatures && p.features.length > 0) {
    lines.push('\n*Key Features:*');
    p.features.forEach((f) => lines.push(`• ${f}`));
  }
  if (includeVideo && p.videoUrl) {
    lines.push(`\nWatch the demo: ${p.videoUrl}`);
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

function ZarsMark({ width = 44, height = 30, opacity = 1, fill = '#fff' }: { width?: number; height?: number; opacity?: number; fill?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 648 445" width={width} height={height} style={{ opacity }}>
      <path
        d="M251.0,444.1C244.6,442.8 240.9,440.1 238.9,435.4C234.9,426.4 236.9,423.3 259.5,404.9C271.2,395.4 283.6,385.4 354.4,328.6C366.0,319.3 378.6,308.9 382.5,305.5C392.8,296.4 410.4,283.2 414.2,281.6C419.9,279.2 428.0,278.8 434.3,280.5C440.7,282.2 446.9,285.9 466.0,299.6C522.3,340.0 548.2,359.4 552.4,364.1C556.1,368.1 556.2,368.4 555.8,374.5C555.3,382.8 553.4,385.1 535.6,400.0C527.9,406.4 513.6,418.3 504.0,426.4C493.4,435.3 484.8,441.7 482.0,442.7C477.8,444.4 469.7,444.5 366.0,444.6C304.7,444.7 252.9,444.5 251.0,444.1ZM63.0,443.0C28.6,442.5 22.9,442.2 19.0,440.7C12.1,438.0 7.4,434.3 3.8,428.7C0.9,424.1 0.5,422.8 0.5,416.5C0.6,405.7 5.3,398.8 28.9,374.6C52.2,350.9 71.7,333.8 159.0,260.4C195.0,230.2 201.7,224.6 227.4,202.5C238.9,192.6 252.9,180.7 258.4,176.1C264.0,171.5 271.6,164.9 275.5,161.5C279.4,158.1 286.6,152.1 291.5,148.0C296.4,144.0 305.2,136.6 311.0,131.5C322.4,121.4 343.9,103.0 361.4,88.1C367.5,83.0 376.1,75.5 380.5,71.6C384.9,67.7 393.1,60.4 398.8,55.5C410.2,45.5 420.4,36.5 440.3,18.4C448.8,10.7 455.8,5.3 459.6,3.4L465.5,0.5L545.5,0.5C632.9,0.6 631.1,0.4 634.1,6.2C634.7,7.5 636.4,9.7 637.8,11.2C640.2,13.8 640.5,13.9 642.1,12.4C643.8,10.9 644.0,11.0 645.9,14.1C648.8,18.8 648.6,24.5 645.3,31.0C640.8,40.1 621.7,58.8 560.6,113.9C551.2,122.3 539.7,132.7 535.0,136.9C524.1,146.7 463.9,199.7 445.1,216.0C437.1,222.9 424.7,233.7 417.4,240.0C380.8,271.9 358.0,291.7 332.6,313.5C276.3,361.9 244.7,389.0 220.6,409.5C207.0,421.1 193.2,432.8 189.9,435.6C186.7,438.4 182.3,441.3 180.2,442.0C175.9,443.6 127.2,444.0 63.0,443.0ZM187.5,196.1C184.2,194.4 174.5,187.8 166.0,181.6C157.5,175.3 140.6,163.0 128.5,154.3C89.9,126.6 80.6,119.8 77.2,116.6C68.2,108.3 67.2,96.0 74.6,86.6C77.8,82.6 136.1,27.1 144.4,20.3C147.2,18.0 151.2,14.7 153.2,13.0C159.4,7.7 164.3,4.5 169.0,2.4C173.3,0.6 177.1,0.5 276.0,0.2L378.4,-0.1L384.5,2.1C402.1,8.4 405.9,21.6 394.1,35.8C385.1,46.6 306.5,117.9 266.0,152.0C262.4,155.0 255.4,161.1 250.5,165.5C234.7,179.6 217.1,193.9 212.7,196.2C209.9,197.6 206.1,198.5 201.0,198.7C194.1,199.1 193.0,198.9 187.5,196.1Z"
        fill={fill}
        fillRule="evenodd"
      />
    </svg>
  );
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
  const [drawerProduct, setDrawerProduct] = useState<Product | null>(null);
  const [fullPageProduct, setFullPageProduct] = useState<Product | null>(null);
  const [shareModalProduct, setShareModalProduct] = useState<Product | null>(null);
  const [mediaTab, setMediaTab] = useState<'video' | 'shots'>('video');
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [audience, setAudience] = useState<'client' | 'partner'>('client');
  const [incVideo, setIncVideo] = useState(true);
  const [incPic, setIncPic] = useState(true);
  const [incFeats, setIncFeats] = useState(false);
  const [followedIds, setFollowedIds] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('zars-prod-follows') || '{}');
    } catch {
      return {};
    }
  });
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);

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

  const toggleFollow = (id: string) => {
    setFollowedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      localStorage.setItem('zars-prod-follows', JSON.stringify(next));
      onToast(next[id] ? 'Following product updates' : 'Unfollowed product updates');
      return next;
    });
  };

  const filtered = products.filter(
    (p) =>
      (catFilter === 'all' || p.category === catFilter) &&
      (!search || `${p.name} ${p.tagline} ${p.category} ${p.description}`.toLowerCase().includes(search.toLowerCase()))
  );

  const shareWhatsApp = (p: Product, customText?: string) => {
    const text = customText ?? buildShareText(p, company, cur, { audience, includeVideo: incVideo, includeFeatures: incFeats });
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const copyDetails = async (p: Product, customText?: string) => {
    const text = customText ?? buildShareText(p, company, cur, { audience, includeVideo: true, includeFeatures: true });
    try {
      await navigator.clipboard.writeText(text);
      onToast(`Copied ${p.name} details to clipboard`);
    } catch {
      onToast('Clipboard unavailable');
    }
  };

  const nativeShare = async (p: Product) => {
    const text = buildShareText(p, company, cur, { audience, includeVideo: true, includeFeatures: true });
    if (navigator.share) {
      try {
        await navigator.share({ title: p.name, text, url: p.videoUrl || window.location.href });
        return;
      } catch {
        /* cancelled */
      }
    }
    setShareModalProduct(p);
  };

  const openFullPage = (p: Product) => {
    setDrawerProduct(null);
    setFullPageProduct(p);
    setMediaTab(p.videoUrl ? 'video' : 'shots');
    setActiveImgIdx(0);
  };

  const openEdit = (p: Product) => {
    setDrawerProduct(null);
    setIsNewModal(false);
    setEditing({ ...p, features: [...p.features], images: [...p.images] });
  };

  const categories = Array.from(new Set([...products.map((p) => p.category), ...CAT_OPTIONS]));
  const activeCount = products.filter((p) => p.status === 'Active').length;
  const videoCount = products.filter((p) => !!p.videoUrl).length;
  const totalFeatures = products.reduce((s, p) => s + p.features.length, 0);
  const catCount = new Set(products.map((p) => p.category)).size;

  const productUpdates = (data.activity || [])
    .filter((a) => /product|pos|erp|software|release|price|demo/i.test(a.text))
    .slice(0, 4);

  // Sync fullPageProduct / drawerProduct with latest data after edit
  const liveFull = fullPageProduct ? products.find((x) => x.id === fullPageProduct.id) || null : null;
  const liveDrawer = drawerProduct ? products.find((x) => x.id === drawerProduct.id) || null : null;

  // ===== FULL PRODUCT PAGE (ProductView.dc.html) =====
  if (liveFull) {
    const p = liveFull;
    const vid = getVideoEmbed(p.videoUrl);
    const glow = CAT_GLOW[p.category] || 'rgba(182, 106, 255, 0.5)';
    const msgPreview = buildShareText(p, company, cur, { audience, includeVideo: incVideo, includeFeatures: incFeats });
    const moreProducts = products.filter((x) => x.id !== p.id).slice(0, 3);
    const isFollowing = !!followedIds[p.id];

    return (
      <div className="zt-hub rise">
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: -240,
            top: -300,
            width: 820,
            height: 820,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${glow}, transparent 62%)`,
            opacity: 0.45,
            pointerEvents: 'none',
          }}
        />

        {/* Top Bar */}
        <div style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <button
            className="zb-ghost"
            onClick={() => setFullPageProduct(null)}
            style={{ height: 42, padding: '0 14px', fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            ← Products
          </button>
          <div style={{ fontSize: 13.5, color: 'var(--zt-muted)' }}>
            Products <span style={{ padding: '0 6px' }}>/</span> {p.category} <span style={{ padding: '0 6px' }}>/</span>{' '}
            <span style={{ color: 'var(--zt-text)', fontWeight: 600 }}>{p.name}</span>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
            <button
              className="zb-ghost"
              onClick={() => openEdit(p)}
              style={{ height: 42, padding: '0 16px', fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 7 }}
            >
              Edit product
            </button>
          </div>
        </div>

        {/* HERO: Media + Info */}
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 22, marginTop: 22, alignItems: 'start' }}>
          {/* Left Media Card */}
          <div style={{ borderRadius: 24, padding: 16, background: 'var(--zt-card)', border: '1px solid rgba(var(--zt-line), 0.14)' }}>
            <div style={{ display: 'flex', gap: 6, padding: 4, borderRadius: 12, background: 'rgba(var(--zt-surf), 0.05)', width: 'fit-content', marginBottom: 14 }}>
              <button
                onClick={() => setMediaTab('video')}
                style={{
                  height: 36,
                  padding: '0 15px',
                  borderRadius: 9,
                  border: 0,
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  background: mediaTab === 'video' ? 'var(--zt-inv-bg)' : 'transparent',
                  color: mediaTab === 'video' ? 'var(--zt-inv-fg)' : 'var(--zt-t2)',
                }}
              >
                Demo video
              </button>
              <button
                onClick={() => setMediaTab('shots')}
                style={{
                  height: 36,
                  padding: '0 15px',
                  borderRadius: 9,
                  border: 0,
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  background: mediaTab === 'shots' ? 'var(--zt-inv-bg)' : 'transparent',
                  color: mediaTab === 'shots' ? 'var(--zt-inv-fg)' : 'var(--zt-t2)',
                }}
              >
                Screenshots ({p.images.length})
              </button>
            </div>

            {mediaTab === 'video' ? (
              vid.embedUrl ? (
                <div style={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 18, overflow: 'hidden', background: '#08060F' }}>
                  <iframe
                    src={vid.embedUrl}
                    title={`${p.name} Demo`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    position: 'relative',
                    aspectRatio: '16 / 9',
                    borderRadius: 18,
                    overflow: 'hidden',
                    background: `radial-gradient(circle at 28% 30%, ${glow}, transparent 55%), linear-gradient(150deg, #1E0F42, #08060F 70%)`,
                    color: '#fff',
                  }}
                >
                  <div style={{ position: 'absolute', left: 20, top: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 34, height: 34, borderRadius: '50%', background: '#190B35', border: '1px solid rgba(182,106,255,.5)', display: 'grid', placeItems: 'center' }}>
                      <ZarsMark width={18} height={12} />
                    </span>
                    <div>
                      <div style={{ fontSize: 14.5, fontWeight: 600 }}>{p.name} — product demo</div>
                      <div style={{ fontSize: 12, color: '#C9C3D6' }}>{company} · {p.videoUrl ? vid.kind : 'No video linked'}</div>
                    </div>
                  </div>
                  <div style={{ position: 'absolute', left: 22, bottom: 20, fontSize: 28, fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.03em' }}>
                    {p.name.split(' ').slice(0, 2).join(' ')}.<br />
                    <span style={{ color: '#B66AFF' }}>{p.category}</span>
                  </div>
                  {p.videoUrl ? (
                    <a
                      href={p.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: 76,
                        height: 76,
                        borderRadius: '50%',
                        background: '#fff',
                        color: '#08060F',
                        display: 'grid',
                        placeItems: 'center',
                        boxShadow: '0 0 0 10px rgba(255,255,255,.12), 0 0 60px rgba(139,53,255,.85)',
                        textDecoration: 'none',
                        fontSize: 24,
                      }}
                    >
                      ▶
                    </a>
                  ) : (
                    <button
                      onClick={() => openEdit(p)}
                      style={{
                        position: 'absolute',
                        right: 16,
                        bottom: 16,
                        padding: '8px 14px',
                        borderRadius: 10,
                        border: '1px solid rgba(217,185,255,.35)',
                        background: 'rgba(8,6,15,.75)',
                        color: '#fff',
                        fontWeight: 600,
                        fontSize: 12.5,
                        cursor: 'pointer',
                      }}
                    >
                      + Add demo link
                    </button>
                  )}
                </div>
              )
            ) : (
              <div
                style={{
                  position: 'relative',
                  aspectRatio: '16 / 9',
                  borderRadius: 18,
                  overflow: 'hidden',
                  background: `radial-gradient(circle at 50% 45%, ${glow}, transparent 60%), linear-gradient(160deg, #190B35, #08060F)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {p.images.length > 0 ? (
                  <img
                    src={p.images[activeImgIdx] || p.images[0]}
                    alt={p.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <ZarsMark width={180} height={124} />
                )}
                <span style={{ position: 'absolute', left: 14, bottom: 12, fontSize: 12, padding: '4px 10px', borderRadius: 8, background: 'rgba(8,6,15,.75)', color: '#fff' }}>
                  {p.images.length > 0 ? `${activeImgIdx + 1} / ${p.images.length}` : '0 / 0'}
                </span>
              </div>
            )}

            {/* 5-slot Thumbnail Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 10, marginTop: 12 }}>
              <button
                onClick={() => setMediaTab('video')}
                aria-label="Demo video"
                style={{
                  height: 64,
                  borderRadius: 12,
                  border: `2px solid ${mediaTab === 'video' ? '#B66AFF' : 'rgba(var(--zt-line), 0.16)'}`,
                  background: 'linear-gradient(150deg, #1E0F42, #08060F)',
                  color: '#fff',
                  fontSize: 18,
                  cursor: 'pointer',
                }}
              >
                ▶
              </button>
              {p.images.slice(0, 3).map((im, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setMediaTab('shots');
                    setActiveImgIdx(i);
                  }}
                  style={{
                    height: 64,
                    borderRadius: 12,
                    overflow: 'hidden',
                    padding: 0,
                    border: `2px solid ${mediaTab === 'shots' && activeImgIdx === i ? '#B66AFF' : 'rgba(var(--zt-line), 0.16)'}`,
                    background: '#190B35',
                    cursor: 'pointer',
                  }}
                >
                  <img src={im} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                </button>
              ))}
              <button
                onClick={() => openEdit(p)}
                style={{
                  height: 64,
                  borderRadius: 12,
                  border: '1px dashed rgba(var(--zt-line), 0.35)',
                  background: 'none',
                  color: 'var(--zt-muted)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                + Add
              </button>
            </div>
          </div>

          {/* Right Info & CTA Card */}
          <div
            style={{
              borderRadius: 24,
              padding: 26,
              background: 'linear-gradient(165deg, rgba(139, 53, 255, 0.14), var(--zt-card) 45%)',
              border: '1px solid rgba(var(--zt-line), 0.16)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 600, padding: '5px 12px', borderRadius: 99, background: 'rgba(139,53,255,.18)', border: '1px solid rgba(182,106,255,.4)', color: 'var(--zt-acc)' }}>
                {p.category}
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, padding: '5px 12px', borderRadius: 99, color: 'var(--zt-ok)', background: 'rgba(60,200,140,.12)', border: '1px solid rgba(60,200,140,.3)' }}>
                {p.status}
              </span>
            </div>

            <div>
              <h1 style={{ margin: 0, fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.08 }}>{p.name}</h1>
              {p.tagline && <p style={{ margin: '10px 0 0', fontSize: 15.5, lineHeight: 1.5, color: 'var(--zt-t2)' }}>{p.tagline}</p>}
            </div>

            <div style={{ padding: '16px 18px', borderRadius: 16, background: 'var(--zt-price-box)', border: '1px solid rgba(var(--zt-line), 0.12)' }}>
              <div style={{ fontSize: 12, color: 'var(--zt-muted)' }}>Starting price</div>
              <div className="zb-price-grad" style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.02em', marginTop: 2 }}>
                {p.price > 0 ? money(p.price, cur) : 'Custom Pricing'}
              </div>
            </div>

            <button
              onClick={() => shareWhatsApp(p)}
              style={{
                height: 50,
                borderRadius: 14,
                border: 0,
                background: '#25A162',
                color: '#fff',
                fontWeight: 700,
                fontSize: 15.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: 'pointer',
                boxShadow: '0 10px 28px rgba(37,161,98,.32)',
              }}
            >
              <Icon name="whatsapp" size={18} />
              Share on WhatsApp
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button className="zb-ghost" onClick={() => copyDetails(p)} style={{ height: 44, fontSize: 14 }}>
                Copy details
              </button>
              <button className="zb-ghost" onClick={() => nativeShare(p)} style={{ height: 44, fontSize: 14 }}>
                Share link
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 12, background: 'rgba(var(--zt-surf), 0.05)' }}>
                <div style={{ fontSize: 12, color: 'var(--zt-muted)' }}>Features</div>
                <div style={{ fontSize: 21, fontWeight: 700 }}>{p.features.length}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 12, background: 'rgba(var(--zt-surf), 0.05)' }}>
                <div style={{ fontSize: 12, color: 'var(--zt-muted)' }}>Demo</div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>{p.videoUrl ? vid.kind : 'None'}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 12, background: 'rgba(var(--zt-surf), 0.05)' }}>
                <div style={{ fontSize: 12, color: 'var(--zt-muted)' }}>Pictures</div>
                <div style={{ fontSize: 21, fontWeight: 700 }}>{p.images.length}</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 14, border: '1px solid rgba(182,106,255,.28)' }}>
              <Icon name="bell" size={18} color="var(--zt-acc)" />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Get product updates</div>
                <div style={{ fontSize: 12, color: 'var(--zt-muted)' }}>Releases, prices, new demo material</div>
              </div>
              <button
                onClick={() => toggleFollow(p.id)}
                style={{
                  height: 36,
                  padding: '0 14px',
                  borderRadius: 10,
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  border: isFollowing ? 0 : '1px solid rgba(var(--zt-line), 0.3)',
                  background: isFollowing ? '#8B35FF' : 'none',
                  color: isFollowing ? '#fff' : 'var(--zt-text)',
                }}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            </div>
          </div>
        </div>

        {/* OVERVIEW + KEY FEATURES */}
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 22, marginTop: 22 }}>
          <div style={{ borderRadius: 24, padding: 26, background: 'var(--zt-card)', border: '1px solid rgba(var(--zt-line), 0.14)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--zt-acc2)' }}>Overview</div>
            <p style={{ margin: '14px 0 0', fontSize: 20, fontWeight: 500, lineHeight: 1.5, color: 'var(--zt-t4)', whiteSpace: 'pre-wrap' }}>
              {p.description || p.tagline || 'No overview added yet.'}
            </p>
          </div>
          <div style={{ borderRadius: 24, padding: 26, background: 'var(--zt-card)', border: '1px solid rgba(var(--zt-line), 0.14)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--zt-acc2)' }}>
              Key features ({p.features.length})
            </div>
            <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
              {p.features.length === 0 ? (
                <div style={{ color: 'var(--zt-muted)', fontSize: 14 }}>No features listed yet.</div>
              ) : (
                p.features.map((f, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      padding: '12px 14px',
                      borderRadius: 14,
                      background: 'rgba(var(--zt-surf), 0.04)',
                      border: '1px solid rgba(var(--zt-line), 0.10)',
                    }}
                  >
                    <span
                      style={{
                        flex: 'none',
                        fontSize: 12.5,
                        fontWeight: 700,
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        background: 'rgba(139, 53, 255, 0.22)',
                        border: '1px solid rgba(182, 106, 255, 0.45)',
                        color: 'var(--zt-acc)',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span style={{ fontSize: 14.5, color: 'var(--zt-t4)' }}>{f}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* SHARE KIT + PRODUCT UPDATES */}
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 22, marginTop: 22 }}>
          <div style={{ borderRadius: 24, padding: 26, background: 'var(--zt-card)', border: '1px solid rgba(var(--zt-line), 0.14)', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--zt-acc2)' }}>Share kit</div>
              <div style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 12, background: 'rgba(var(--zt-surf), 0.05)' }}>
                {(['client', 'partner'] as const).map((a) => (
                  <button
                    key={a}
                    onClick={() => setAudience(a)}
                    style={{
                      height: 32,
                      padding: '0 14px',
                      borderRadius: 8,
                      border: 0,
                      fontWeight: 600,
                      fontSize: 12.5,
                      cursor: 'pointer',
                      background: audience === a ? '#8B35FF' : 'transparent',
                      color: audience === a ? '#fff' : 'var(--zt-t2)',
                      textTransform: 'capitalize',
                    }}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ borderRadius: 16, background: '#0B2A1F', border: '1px solid rgba(60,200,140,.28)', padding: '14px 16px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#7FE0B0', marginBottom: 6 }}>WhatsApp message</div>
              <div style={{ fontSize: 13.5, lineHeight: 1.55, color: '#E6F5EE', whiteSpace: 'pre-line' }}>{msgPreview}</div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(var(--zt-line), 0.16)', fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={incVideo} onChange={(e) => setIncVideo(e.target.checked)} style={{ accentColor: '#8B35FF' }} />
                Demo video link
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(var(--zt-line), 0.16)', fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={incPic} onChange={(e) => setIncPic(e.target.checked)} style={{ accentColor: '#8B35FF' }} />
                Picture
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(var(--zt-line), 0.16)', fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={incFeats} onChange={(e) => setIncFeats(e.target.checked)} style={{ accentColor: '#8B35FF' }} />
                Feature list
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="zb-ghost" onClick={() => copyDetails(p, msgPreview)} style={{ flex: 1, height: 44, fontSize: 14 }}>
                Copy message
              </button>
              <button
                onClick={() => shareWhatsApp(p, msgPreview)}
                style={{ flex: 1.4, height: 44, borderRadius: 12, border: 0, background: '#25A162', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
              >
                Send on WhatsApp
              </button>
            </div>
          </div>

          <div style={{ borderRadius: 24, padding: 26, background: 'var(--zt-card)', border: '1px solid rgba(var(--zt-line), 0.14)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--zt-acc2)' }}>Product updates</div>
            <div style={{ marginTop: 12 }}>
              {(productUpdates.length > 0
                ? productUpdates.map((u, idx) => ({
                    kind: idx === 0 ? 'Release' : 'Update',
                    title: u.text,
                    when: u.date,
                    dot: idx % 2 === 0 ? '#B66AFF' : '#3CC88C',
                  }))
                : [
                    { kind: 'Catalog', title: `${p.name} ready for client sharing`, when: p.createdDate || 'Active', dot: '#B66AFF' },
                    { kind: 'Pricing', title: p.price > 0 ? `Starting at ${money(p.price, cur)}` : 'Custom enterprise pricing', when: 'Current', dot: '#3CC88C' },
                  ]
              ).map((u, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '14px 1fr auto', gap: 12, padding: '12px 0', borderBottom: '1px solid rgba(var(--zt-line), 0.10)', alignItems: 'start' }}>
                  <span style={{ width: 9, height: 9, marginTop: 5, borderRadius: '50%', background: u.dot, boxShadow: `0 0 8px ${u.dot}` }} />
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--zt-acc)' }}>{u.kind}</div>
                    <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>{u.title}</div>
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--zt-muted)' }}>{u.when}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* MORE PRODUCTS */}
        {moreProducts.length > 0 && (
          <div style={{ position: 'relative', marginTop: 26 }}>
            <h2 style={{ margin: '0 0 12px', fontSize: 19, fontWeight: 700 }}>More products</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              {moreProducts.map((mp) => (
                <button
                  key={mp.id}
                  onClick={() => openFullPage(mp)}
                  className="zb-card"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, textAlign: 'left', color: 'var(--zt-text)', cursor: 'pointer' }}
                >
                  <span style={{ width: 52, height: 52, borderRadius: 13, background: `radial-gradient(circle at 70% 30%, ${CAT_GLOW[mp.category] || 'rgba(139,53,255,.7)'}, #190B35)`, display: 'grid', placeItems: 'center', flex: 'none' }}>
                    <ZarsMark width={26} height={18} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 11.5, color: 'var(--zt-muted)' }}>{mp.category}</span>
                    <span style={{ display: 'block', fontSize: 15.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mp.name}</span>
                  </span>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{mp.price > 0 ? money(mp.price, cur) : 'Custom'}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {editing && (
          <ProductEditorModal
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
            onToast={onToast}
          />
        )}
      </div>
    );
  }

  // ===== MAIN CATALOG / LIST HUB (Main.dc.html) =====
  return (
    <div className="zt-hub rise">
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: -200,
          top: -320,
          width: 820,
          height: 820,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(139,53,255,.26), transparent 62%)',
          pointerEvents: 'none',
        }}
      />

      {/* 4 Glowing-Dot Stat Cards */}
      <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        {[
          { label: 'Software products', value: products.length, note: `${activeCount} active in catalog`, dot: '#8B35FF' },
          { label: 'With demo video', value: videoCount, note: 'YouTube & Google Drive', dot: '#B66AFF' },
          { label: 'Total features', value: totalFeatures, note: 'Ready to share with clients', dot: '#3CC88C' },
          { label: 'Categories', value: catCount, note: `${company} portfolio`, dot: '#7C6BFF' },
        ].map((s, i) => (
          <div key={i} style={{ padding: '18px 20px', borderRadius: 18, background: 'var(--zt-cardg)', border: '1px solid rgba(var(--zt-line), 0.12)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--zt-t2)' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.dot, boxShadow: `0 0 10px ${s.dot}` }} />
              {s.label}
            </div>
            <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 6 }}>{s.value}</div>
            <div style={{ fontSize: 12.5, color: 'var(--zt-muted)' }}>{s.note}</div>
          </div>
        ))}
      </div>

      {/* Main Split: Catalog + Product Updates Rail */}
      <div style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: 22, marginTop: 22, alignItems: 'flex-start' }}>
        <div style={{ flex: '999 1 540px', minWidth: 0 }}>
          {/* Search + Category Filter Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                height: 42,
                padding: '0 14px',
                borderRadius: 12,
                background: 'rgba(var(--zt-surf), 0.05)',
                border: '1px solid rgba(var(--zt-line), 0.14)',
                color: 'var(--zt-muted)',
                flex: '1 1 220px',
                maxWidth: 320,
              }}
            >
              <Icon name="search" size={15} />
              <input
                type="search"
                placeholder="Search software products…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ flex: 1, minWidth: 0, background: 'none', border: 0, outline: 'none', color: 'var(--zt-text)', fontSize: 13.5 }}
              />
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {['all', ...categories.slice(0, 5)].map((cat) => {
                const on = catFilter === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setCatFilter(cat)}
                    style={{
                      height: 36,
                      padding: '0 14px',
                      borderRadius: 10,
                      border: on ? 0 : '1px solid rgba(var(--zt-line), 0.16)',
                      background: on ? '#8B35FF' : 'rgba(var(--zt-surf), 0.04)',
                      color: on ? '#fff' : 'var(--zt-t2)',
                      fontWeight: 600,
                      fontSize: 12.5,
                      cursor: 'pointer',
                    }}
                  >
                    {cat === 'all' ? 'All' : cat}
                  </button>
                );
              })}
            </div>
          </div>

          <p style={{ fontSize: 13, color: 'var(--zt-muted)', margin: '12px 0 16px' }}>
            Open a product to see screenshots, watch the demo, or share it on WhatsApp.
          </p>

          {sub === 'list' ? (
            <div style={{ borderRadius: 18, background: 'var(--zt-card)', border: '1px solid rgba(var(--zt-line), 0.14)', overflow: 'hidden' }}>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Software Product</th>
                      <th>Category</th>
                      <th>Status</th>
                      <th className="num">Starting Price</th>
                      <th className="num">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((p) => (
                      <tr key={p.id} className="click" onClick={() => openFullPage(p)}>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--zt-text)' }}>{p.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--zt-muted)' }}>{p.tagline}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: 11.5, fontWeight: 600, padding: '4px 10px', borderRadius: 99, background: 'rgba(139,53,255,.15)', color: 'var(--zt-acc)' }}>
                            {p.category}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--zt-ok)' }}>{p.status}</span>
                        </td>
                        <td className="num" style={{ fontWeight: 700 }}>
                          {p.price > 0 ? money(p.price, cur) : 'Custom'}
                        </td>
                        <td className="num" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setShareModalProduct(p)}
                            style={{ height: 32, padding: '0 12px', borderRadius: 9, border: 0, background: '#8B35FF', color: '#fff', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                          >
                            Share
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 36, borderRadius: 20, background: 'var(--zt-card)', border: '1px solid rgba(var(--zt-line), 0.14)', textAlign: 'center' }}>
              <p style={{ color: 'var(--zt-muted)', marginBottom: 14 }}>No software products match your filter.</p>
              <button
                onClick={() => {
                  setIsNewModal(true);
                  setEditing({ id: '', name: '', category: 'POS Software', price: 0, status: 'Active', tagline: '', description: '', features: [], images: [], videoUrl: '', createdDate: '' });
                }}
                style={{ height: 42, padding: '0 18px', borderRadius: 12, border: 0, background: '#8B35FF', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
              >
                + Add first software product
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 16 }}>
              {filtered.map((p) => {
                const glow = CAT_GLOW[p.category] || 'rgba(182, 106, 255, 0.5)';
                const accent = CAT_ACCENT[p.category] || '#B66AFF';
                return (
                  <article key={p.id} className="zb-card">
                    <button
                      onClick={() => setDrawerProduct(p)}
                      style={{
                        display: 'block',
                        width: '100%',
                        padding: 0,
                        border: 0,
                        textAlign: 'left',
                        color: '#fff',
                        position: 'relative',
                        height: 168,
                        background: `radial-gradient(circle at 70% 20%, ${glow}, transparent 60%), linear-gradient(160deg, #190B35, #08060F 75%)`,
                        overflow: 'hidden',
                        cursor: 'pointer',
                      }}
                    >
                      {p.images[0] ? (
                        <img src={p.images[0]} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85, display: 'block' }} />
                      ) : (
                        <>
                          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(217,185,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(217,185,255,.06) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
                          <div style={{ position: 'absolute', right: -16, bottom: -10 }}>
                            <ZarsMark width={160} height={110} opacity={0.22} fill="#D9B9FF" />
                          </div>
                          <div style={{ position: 'absolute', left: 18, bottom: 16, width: '58%', height: 82, borderRadius: 10, background: 'rgba(13,9,24,.85)', border: '1px solid rgba(217,185,255,.2)', padding: 9, display: 'grid', gridTemplateColumns: '26px 1fr', gap: 7 }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                              <i style={{ height: 5, borderRadius: 3, background: accent }} />
                              <i style={{ height: 5, borderRadius: 3, background: 'rgba(217,185,255,.22)' }} />
                              <i style={{ height: 5, borderRadius: 3, background: 'rgba(217,185,255,.22)' }} />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4 }}>
                              {[40, 62, 50, 82, 68].map((h, idx) => (
                                <i key={idx} style={{ flex: 1, height: `${h}%`, borderRadius: 2, background: idx === 3 ? accent : 'rgba(182,106,255,.42)' }} />
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                      <span style={{ position: 'absolute', top: 12, left: 12, fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 99, background: 'rgba(8,6,15,.72)', border: '1px solid rgba(217,185,255,.25)', color: '#fff' }}>
                        {p.category}
                      </span>
                      {p.videoUrl && (
                        <span style={{ position: 'absolute', top: 12, right: 12, fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 99, background: '#fff', color: '#08060F' }}>
                          ▶ Demo video
                        </span>
                      )}
                    </button>

                    <div style={{ padding: '16px 18px 18px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          onClick={() => openFullPage(p)}
                          style={{ padding: 0, border: 0, background: 'none', color: 'var(--zt-text)', textAlign: 'left', fontSize: 18, fontWeight: 700, flex: 1, cursor: 'pointer' }}
                        >
                          {p.name}
                        </button>
                        <span style={{ fontSize: 11.5, fontWeight: 600, padding: '3px 9px', borderRadius: 99, color: 'var(--zt-ok)', background: 'rgba(60,200,140,.12)', border: '1px solid rgba(60,200,140,.3)' }}>
                          {p.status}
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.48, color: 'var(--zt-t2)' }}>
                        {p.tagline || p.description.slice(0, 95)}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 2 }}>
                        {p.features.slice(0, 3).map((f, idx) => (
                          <span key={idx} style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 7, background: 'rgba(var(--zt-surf), 0.06)', color: 'var(--zt-t3)' }}>
                            {f.length > 26 ? `${f.slice(0, 25)}…` : f}
                          </span>
                        ))}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 'auto', paddingTop: 12, borderTop: '1px solid rgba(var(--zt-line), 0.10)' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 11.5, color: 'var(--zt-muted)' }}>Starting price</div>
                          <div style={{ fontSize: 20, fontWeight: 700 }}>{p.price > 0 ? money(p.price, cur) : 'Custom'}</div>
                        </div>
                        <button className="zb-ghost" onClick={() => openFullPage(p)} style={{ height: 40, padding: '0 13px', fontSize: 13 }}>
                          Open
                        </button>
                        <button
                          onClick={() => setShareModalProduct(p)}
                          style={{ height: 40, padding: '0 14px', borderRadius: 12, border: 0, background: '#8B35FF', color: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <Icon name="share" size={14} />
                          Share
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Rail: Product Updates */}
        <aside
          style={{
            flex: '1 1 280px',
            maxWidth: 350,
            borderRadius: 20,
            background: 'linear-gradient(170deg, rgba(139, 53, 255, 0.12), var(--zt-card) 45%)',
            border: '1px solid rgba(var(--zt-line), 0.14)',
            padding: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, flex: 1, fontSize: 17, fontWeight: 700 }}>Product updates</h2>
            <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 6, background: 'rgba(var(--zt-line), 0.15)', color: 'var(--zt-acc)' }}>
              Live
            </span>
          </div>
          <p style={{ margin: '6px 0 12px', fontSize: 12.5, color: 'var(--zt-muted)', lineHeight: 1.45 }}>
            Follow a product to track its releases, price changes and new demo material.
          </p>
          {(productUpdates.length > 0
            ? productUpdates.map((u, idx) => ({
                kind: idx === 0 ? 'Release' : 'Catalog',
                when: u.date,
                title: u.text,
                product: company,
                dot: idx % 2 === 0 ? '#B66AFF' : '#3CC88C',
              }))
            : products.slice(0, 3).map((p, idx) => ({
                kind: p.videoUrl ? 'Demo ready' : 'Catalog',
                when: p.createdDate || 'Active',
                title: `${p.name} — ${p.features.length} features`,
                product: p.category,
                dot: idx === 0 ? '#B66AFF' : idx === 1 ? '#8B35FF' : '#3CC88C',
              }))
          ).map((u, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '12px 1fr', gap: 11, padding: '11px 0', borderTop: '1px solid rgba(var(--zt-line), 0.10)' }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', marginTop: 4, background: u.dot, boxShadow: `0 0 8px ${u.dot}` }} />
              <div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--zt-acc)' }}>{u.kind}</span>
                  <span style={{ fontSize: 11.5, color: 'var(--zt-muted)' }}>{u.when}</span>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>{u.title}</div>
                <div style={{ fontSize: 12, color: 'var(--zt-muted)', marginTop: 2 }}>{u.product}</div>
              </div>
            </div>
          ))}
        </aside>
      </div>

      {/* SLIDE-OVER DETAIL DRAWER */}
      {liveDrawer && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(4,3,8,.62)', display: 'flex', justifyContent: 'flex-end', zIndex: 60 }}
          onClick={() => setDrawerProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 560,
              height: '100%',
              background: 'var(--zt-panel)',
              color: 'var(--zt-text)',
              borderLeft: '1px solid rgba(var(--zt-line), 0.18)',
              boxShadow: '-24px 0 70px rgba(0,0,0,.45)',
              overflowY: 'auto',
              padding: '22px 26px 36px',
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, padding: '5px 11px', borderRadius: 99, background: 'rgba(139,53,255,.18)', color: 'var(--zt-acc)' }}>
                {liveDrawer.category}
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, padding: '5px 11px', borderRadius: 99, color: 'var(--zt-ok)', background: 'rgba(60,200,140,.12)' }}>
                {liveDrawer.status}
              </span>
              <button
                onClick={() => openFullPage(liveDrawer)}
                style={{ marginLeft: 'auto', background: 'none', border: 0, color: 'var(--zt-acc)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
              >
                Full page ↗
              </button>
              <button className="zb-ghost" onClick={() => openEdit(liveDrawer)} style={{ height: 36, padding: '0 12px', fontSize: 13 }}>
                Edit
              </button>
              <button className="zb-ghost" onClick={() => setDrawerProduct(null)} style={{ width: 36, height: 36, fontSize: 16 }}>
                ×
              </button>
            </div>

            <div>
              <h2 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.025em' }}>{liveDrawer.name}</h2>
              {liveDrawer.tagline && <p style={{ margin: '6px 0 0', fontSize: 14.5, color: 'var(--zt-t2)' }}>{liveDrawer.tagline}</p>}
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 12 }}>
                <span className="zb-price-grad" style={{ fontSize: 28, fontWeight: 800 }}>
                  {liveDrawer.price > 0 ? money(liveDrawer.price, cur) : 'Custom Pricing'}
                </span>
                <span style={{ fontSize: 12.5, color: 'var(--zt-muted)' }}>starting price</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                onClick={() => shareWhatsApp(liveDrawer)}
                style={{ height: 44, padding: '0 18px', borderRadius: 12, border: 0, background: '#25A162', color: '#fff', fontWeight: 600, fontSize: 14, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7 }}
              >
                <Icon name="whatsapp" size={16} />
                Share on WhatsApp
              </button>
              <button className="zb-ghost" onClick={() => copyDetails(liveDrawer)} style={{ height: 44, padding: '0 15px', fontSize: 13.5 }}>
                Copy details
              </button>
              <button className="zb-ghost" onClick={() => setShareModalProduct(liveDrawer)} style={{ height: 44, padding: '0 15px', fontSize: 13.5 }}>
                Share kit
              </button>
            </div>

            {liveDrawer.description && (
              <div style={{ paddingTop: 14, borderTop: '1px solid rgba(var(--zt-line), 0.10)' }}>
                <h3 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>Overview</h3>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--zt-t3)' }}>{liveDrawer.description}</p>
              </div>
            )}

            <div style={{ paddingTop: 14, borderTop: '1px solid rgba(var(--zt-line), 0.10)' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700 }}>Key Features ({liveDrawer.features.length})</h3>
              <div style={{ display: 'grid', gap: 8 }}>
                {liveDrawer.features.map((f, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: 'rgba(var(--zt-surf), 0.04)', border: '1px solid rgba(var(--zt-line), 0.10)' }}>
                    <span style={{ width: 24, height: 24, borderRadius: 7, background: 'rgba(139,53,255,.22)', color: 'var(--zt-acc)', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>
                      ✓
                    </span>
                    <span style={{ fontSize: 13.5, color: 'var(--zt-t4)' }}>{f}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SHARE KIT MODAL */}
      {shareModalProduct && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(4,3,8,.68)', display: 'grid', placeItems: 'center', zIndex: 70, padding: 16 }}
          onClick={() => setShareModalProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 500,
              borderRadius: 22,
              background: 'var(--zt-card)',
              color: 'var(--zt-text)',
              border: '1px solid rgba(var(--zt-line), 0.2)',
              boxShadow: '0 30px 90px rgba(0,0,0,.55)',
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, color: 'var(--zt-muted)' }}>Share</div>
                <div style={{ fontSize: 19, fontWeight: 700 }}>{shareModalProduct.name}</div>
              </div>
              <button className="zb-ghost" onClick={() => setShareModalProduct(null)} style={{ width: 38, height: 38, fontSize: 18 }}>
                ×
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, padding: 4, borderRadius: 12, background: 'rgba(var(--zt-surf), 0.05)' }}>
              {(['client', 'partner'] as const).map((a) => (
                <button
                  key={a}
                  onClick={() => setAudience(a)}
                  style={{
                    height: 36,
                    borderRadius: 9,
                    border: 0,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer',
                    background: audience === a ? '#8B35FF' : 'transparent',
                    color: audience === a ? '#fff' : 'var(--zt-t2)',
                    textTransform: 'capitalize',
                  }}
                >
                  {a}
                </button>
              ))}
            </div>
            <div style={{ borderRadius: 14, background: '#0B2A1F', border: '1px solid rgba(60,200,140,.28)', padding: '14px 16px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#7FE0B0', marginBottom: 6 }}>WhatsApp message preview</div>
              <div style={{ fontSize: 13.5, lineHeight: 1.55, color: '#E6F5EE', whiteSpace: 'pre-line' }}>
                {buildShareText(shareModalProduct, company, cur, { audience, includeVideo: incVideo, includeFeatures: incFeats })}
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 10px', borderRadius: 10, border: '1px solid rgba(var(--zt-line), 0.16)', fontSize: 12.5, cursor: 'pointer' }}>
                <input type="checkbox" checked={incVideo} onChange={(e) => setIncVideo(e.target.checked)} style={{ accentColor: '#8B35FF' }} />
                Demo video
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 10px', borderRadius: 10, border: '1px solid rgba(var(--zt-line), 0.16)', fontSize: 12.5, cursor: 'pointer' }}>
                <input type="checkbox" checked={incFeats} onChange={(e) => setIncFeats(e.target.checked)} style={{ accentColor: '#8B35FF' }} />
                Feature list
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="zb-ghost"
                onClick={() => copyDetails(shareModalProduct, buildShareText(shareModalProduct, company, cur, { audience, includeVideo: incVideo, includeFeatures: incFeats }))}
                style={{ flex: 1, height: 44, fontSize: 14 }}
              >
                Copy message
              </button>
              <button
                onClick={() => shareWhatsApp(shareModalProduct, buildShareText(shareModalProduct, company, cur, { audience, includeVideo: incVideo, includeFeatures: incFeats }))}
                style={{ flex: 1.4, height: 44, borderRadius: 12, border: 0, background: '#25A162', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
              >
                Send on WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {editing && (
        <ProductEditorModal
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
          onToast={onToast}
        />
      )}
    </div>
  );
}

function ProductEditorModal({
  product,
  isNew,
  cur,
  onClose,
  onSaved,
  onToast,
}: {
  product: Product;
  isNew: boolean;
  cur: string;
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [name, setName] = useState(product.name);
  const [category, setCategory] = useState(product.category || 'POS Software');
  const [price, setPrice] = useState(String(product.price || 0));
  const [status, setStatus] = useState<Product['status']>(product.status || 'Active');
  const [tagline, setTagline] = useState(product.tagline);
  const [description, setDescription] = useState(product.description);
  const [videoUrl, setVideoUrl] = useState(product.videoUrl);
  const [featuresText, setFeaturesText] = useState(product.features.join('\n'));
  const [images, setImages] = useState<string[]>(product.images);
  const [imgUrlInput, setImgUrlInput] = useState('');
  const [saving, setSaving] = useState(false);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const f of files) {
      const dataUrl = await compressImageFile(f);
      setImages((prev) => [...prev, dataUrl]);
    }
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onToast('Product name is required.');
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<Product> = {
        name: name.trim(),
        category,
        price: Number(price) || 0,
        status,
        tagline: tagline.trim(),
        description: description.trim(),
        videoUrl: videoUrl.trim(),
        features: featuresText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        images,
      };
      if (isNew) {
        await api.createProduct(payload);
        await onSaved(`Product "${name.trim()}" added`);
      } else {
        await api.updateProduct(product.id, { ...product, ...payload } as Product);
        await onSaved(`Product "${name.trim()}" updated`);
      }
    } catch (err) {
      onToast((err as Error).message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="scrim" style={{ display: 'grid', placeItems: 'center', zIndex: 80, padding: 16 }} onClick={onClose}>
      <form
        className="card ed"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
        style={{ width: 'min(620px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
      >
        <div className="row" style={{ marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>{isNew ? 'New software product' : `Edit ${product.name}`}</h3>
          <span className="sp" />
          <button type="button" className="ib" onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </div>

        <div className="f2">
          <label>
            Product name *
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Zar's Restaurant POS" />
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
            Starting price ({cur})
            <input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value as Product['status'])}>
              <option value="Active">Active</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
            </select>
          </label>
        </div>

        <label style={{ marginBottom: 10 }}>
          Tagline
          <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Short 1-line pitch for clients" />
        </label>
        <label style={{ marginBottom: 10 }}>
          Demo video link (YouTube or Google Drive)
          <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." />
        </label>
        <label style={{ marginBottom: 10 }}>
          Overview / Description
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label style={{ marginBottom: 12 }}>
          Key features (one per line)
          <textarea rows={4} value={featuresText} onChange={(e) => setFeaturesText(e.target.value)} placeholder="Instant thermal KOT printing&#10;Table management&#10;Cloud owner reports" />
        </label>

        <div className="sm muted" style={{ fontWeight: 600, marginBottom: 6 }}>
          Screenshots &amp; Pictures ({images.length})
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          {images.map((im, i) => (
            <div key={i} style={{ position: 'relative' }}>
              <img src={im} alt="" style={{ width: 72, height: 54, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }} />
              <button
                type="button"
                onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                style={{ position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: '50%', border: 0, background: 'var(--red)', color: '#fff', fontSize: 12, cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="row" style={{ gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <label className="btn sm" style={{ cursor: 'pointer', margin: 0 }}>
            Upload pictures
            <input type="file" accept="image/*" multiple onChange={handleFiles} style={{ display: 'none' }} />
          </label>
          <input
            className="inp"
            style={{ flex: 1, minWidth: 160 }}
            placeholder="Or paste image URL..."
            value={imgUrlInput}
            onChange={(e) => setImgUrlInput(e.target.value)}
          />
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              if (imgUrlInput.trim()) {
                setImages((prev) => [...prev, imgUrlInput.trim()]);
                setImgUrlInput('');
              }
            }}
          >
            Add URL
          </button>
        </div>

        <div className="row">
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
          <button type="submit" className="btn pri" disabled={saving}>
            {saving ? 'Saving...' : isNew ? 'Add product' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
