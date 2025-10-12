// Editor de Prompt: carregar e salvar prompts + criar agente
import { API_BASE_URL, ENDPOINT_PROMPT_CARREGAR, ENDPOINT_PROMPT_SALVAR, ENDPOINT_CRIAR_AGENTE } from './config.js';

const els = {
  // editor
  prompt: document.getElementById('promptInput'),
  status: document.getElementById('status'),
  // header
  btnCopiar: document.getElementById('btnCopiar'),
  btnBaixar: document.getElementById('btnBaixar'),
  // centro
  btnCopyCenter: document.getElementById('btnCopyCenter'),
  btnDownloadCenter: document.getElementById('btnDownloadCenter'),
  // simples: fluxo/agente/versão
  inputFluxo: document.getElementById('inputFluxo'),
  inputAgente: document.getElementById('inputAgente'),
  inputVersao: document.getElementById('inputVersao'),
  btnCarregarPrompt: document.getElementById('btnCarregarPrompt'),
  // salvar
  btnSalvarPrompt: document.getElementById('btnSalvarPromptMain') || document.getElementById('btnSalvarPrompt'),
  chkAtivo: document.getElementById('chkAtivo'),
  // criar agente (modal)
  btnAbrirCriarAgente: document.getElementById('btnAbrirCriarAgente'),
  modalCriarAgente: document.getElementById('modalCriarAgente'),
  fecharModalCriar: document.getElementById('fecharModalCriar'),
  novoBase: document.getElementById('novoBase'),
  novoVersao: document.getElementById('novoVersao'),
  novoDescricao: document.getElementById('novoDescricao'),
  novoPrompt: document.getElementById('novoPrompt'),
  novoAtivo: document.getElementById('novoAtivo'),
  novoPreview: document.getElementById('novoPreview'),
  btnCriarAgenteConfirm: document.getElementById('btnCriarAgenteConfirm'),
};

// Ajusta rótulos do modal para Fluxo/Agente
try {
  const lblBase = document.querySelector('label[for="novoBase"]');
  if (lblBase) lblBase.textContent = 'Fluxo';
  const lblDesc = document.querySelector('label[for="novoDescricao"]');
  if (lblDesc) lblDesc.textContent = 'Agente';
} catch {}

function setStatus(text, type = 'info') {
  if (!els.status) return;
  els.status.textContent = text || '';
  els.status.dataset.type = type;
}

function openModal(el, open = true) {
  if (!el) return;
  if (open) {
    el.classList.remove('hidden');
    el.setAttribute('aria-hidden', 'false');
  } else {
    el.classList.add('hidden');
    el.setAttribute('aria-hidden', 'true');
  }
}

async function copiarPrompt() {
  const text = els.prompt?.value?.trim() || '';
  if (!text) {
    setStatus('Nada para copiar. Digite seu prompt.', 'warn');
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    setStatus('Prompt copiado para a área de transferência.', 'ok');
  } catch (e) {
    console.error(e);
    setStatus('Não foi possível copiar. Verifique permissões.', 'error');
  }
}

function baixarPrompt() {
  const text = els.prompt?.value?.trim() || '';
  if (!text) {
    setStatus('Nada para baixar. Digite seu prompt.', 'warn');
    return;
  }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const ts = new Date().toISOString().replaceAll(':', '-');
  a.href = url;
  a.download = `prompt_${ts}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  setStatus('Arquivo gerado para download.', 'ok');
}

function extractPrompt(payload) {
  if (payload == null) return '';
  if (Array.isArray(payload)) {
    // procura o primeiro item que traga prompt ou string
    for (const item of payload) {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const p = item.prompt ?? item.conteudo ?? item.data;
        if (typeof p === 'string') return p;
      }
    }
    return '';
  }
  if (typeof payload === 'string') return payload;
  if (typeof payload === 'object') {
    const p = payload.prompt ?? payload.conteudo ?? payload.data;
    return typeof p === 'string' ? p : '';
  }
  return '';
}

async function carregarPrompt() {
  const fluxo = els.inputFluxo?.value?.trim() || '';
  const agente = els.inputAgente?.value?.trim() || '';
  const versao = Number(els.inputVersao?.value || '1') || 1;

  if (!agente) {
    setStatus('Informe o agente.', 'warn');
    els.inputAgente?.focus();
    return;
  }

  setStatus('Carregando prompt…');
  try {
    const res = await fetch(ENDPOINT_PROMPT_CARREGAR, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fluxo, agente, versao }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json().catch(() => ({}));
    const prompt = extractPrompt(data);
    els.prompt.value = String(prompt || '');
    setStatus('Prompt carregado.', 'ok');
  } catch (e) {
    console.error(e);
    setStatus('Erro ao carregar prompt.', 'error');
  }
}

async function salvarPrompt() {
  const fluxo = els.inputFluxo?.value?.trim() || '';
  const agente = els.inputAgente?.value?.trim() || '';
  const conteudo = els.prompt?.value?.trim() || '';
  const ativo = !!els.chkAtivo?.checked;
  const versao = Number(els.inputVersao?.value || '1') || 1;
  if (!agente) {
    setStatus('Informe o agente para salvar.', 'warn');
    els.inputAgente?.focus();
    return;
  }
  if (!conteudo) {
    setStatus('Nada para salvar. Digite seu prompt.', 'warn');
    return;
  }
  setStatus('Salvando prompt…');
  try {
    const body = { fluxo, agente, versao, conteudo, ativo };
    const res = await fetch(ENDPOINT_PROMPT_SALVAR, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // Envia webhook adicional solicitado
    try {
      await fetch(`${API_BASE_URL}/promtp-salvar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {}
    setStatus('Prompt salvo.', 'ok');
  } catch (e) {
    console.error(e);
    setStatus('Erro ao salvar prompt.', 'error');
  }
}

function buildAgentName(base, versao) {
  const slug = String(base || '')
    .normalize('NFD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .toLowerCase();
  const v = Number(versao || 1) || 1;
  return `${slug}_v${v}`;
}

async function criarAgente(payload) {
  setStatus('Criando agente…');
  try {
    // Usa form-urlencoded para evitar preflight CORS em ambientes locais
    const form = new URLSearchParams();
    Object.entries(payload || {}).forEach(([k, v]) => form.append(k, String(v ?? '')));
    const res = await fetch(ENDPOINT_CRIAR_AGENTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: form.toString(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let data;
    try { data = await res.json(); } catch { try { const t = await res.text(); data = t ? { data: t } : {}; } catch { data = {}; } }
    setStatus('Agente criado com sucesso.', 'ok');
    return data;
  } catch (e) {
    console.error(e);
    setStatus('Erro ao criar agente.', 'error');
  }
}

// Eventos: copiar/baixar
els.btnCopiar?.addEventListener('click', copiarPrompt);
els.btnBaixar?.addEventListener('click', baixarPrompt);
els.btnCopyCenter?.addEventListener('click', copiarPrompt);
els.btnDownloadCenter?.addEventListener('click', baixarPrompt);

// Eventos: carregar prompt simples
els.btnCarregarPrompt?.addEventListener('click', carregarPrompt);

// Evento: salvar prompt
els.btnSalvarPrompt?.addEventListener('click', salvarPrompt);

// Modal criar agente
els.btnAbrirCriarAgente?.addEventListener('click', () => openModal(els.modalCriarAgente, true));
els.fecharModalCriar?.addEventListener('click', () => openModal(els.modalCriarAgente, false));
els.modalCriarAgente?.addEventListener('click', (e) => { if (e.target === els.modalCriarAgente) openModal(els.modalCriarAgente, false); });

function updateNovoPreview() {
  const b = els.novoBase?.value || '';
  const v = els.novoVersao?.value || '1';
  if (els.novoPreview) els.novoPreview.textContent = buildAgentName(b, v);
}
['input', 'change', 'keyup'].forEach((ev) => {
  els.novoBase?.addEventListener(ev, updateNovoPreview);
  els.novoVersao?.addEventListener(ev, updateNovoPreview);
});

els.btnCriarAgenteConfirm?.addEventListener('click', async () => {
  const base = els.novoBase?.value?.trim() || '';
  const versao = els.novoVersao?.value?.trim() || '1';
  const nome_final = buildAgentName(base, versao);
  const descricao = els.novoDescricao?.value || '';
  const prompt_inicial = els.novoPrompt?.value || '';
  const ativo = !!els.novoAtivo?.checked;
  if (!base) { setStatus('Informe o nome base.', 'warn'); els.novoBase?.focus(); return; }
  const payload = { nome_base: base, versao: Number(versao), nome_final, descricao, prompt_inicial, ativo };
  const resp = await criarAgente(payload);
  if (resp) {
    if (els.inputAgente) els.inputAgente.value = nome_final;
    localStorage.setItem('cacto:agente', nome_final);
    openModal(els.modalCriarAgente, false);
  }
});

// Persistência simples em localStorage
function loadPrefs() {
  const fluxo = localStorage.getItem('cacto:fluxo') || '';
  const agente = localStorage.getItem('cacto:agente') || '';
  const versao = localStorage.getItem('cacto:versao') || '1';
  if (els.inputFluxo) els.inputFluxo.value = fluxo;
  if (els.inputAgente) els.inputAgente.value = agente;
  if (els.inputVersao) els.inputVersao.value = versao;
}

function wirePrefs() {
  els.inputFluxo?.addEventListener('input', () => {
    localStorage.setItem('cacto:fluxo', els.inputFluxo.value || '');
  });
  els.inputAgente?.addEventListener('input', () => {
    localStorage.setItem('cacto:agente', els.inputAgente.value || '');
  });
  els.inputVersao?.addEventListener('input', () => {
    localStorage.setItem('cacto:versao', els.inputVersao.value || '1');
  });
}

loadPrefs();
wirePrefs();

// Opcional: se quiser auto-carregar quando já houver agente salvo, descomente:
// if ((els.inputAgente?.value || '').trim()) carregarPrompt();
