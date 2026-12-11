import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SidecarApp } from 'sidecar_sdk';

const SELF_PATH = fileURLToPath(import.meta.url);
const __dirname = dirname(SELF_PATH);
const START_SERVER_MTIME = (() => {
  try {
    return Math.floor(statSync(SELF_PATH).mtimeMs);
  } catch {
    return 0;
  }
})();

const app = new SidecarApp();

async function callLsRpc(method, body = {}) {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const token = process.env.ANTIGRAVITY_CSRF_TOKEN || '';
  if (!addr) {
    throw new Error('ANTIGRAVITY_LS_ADDRESS not set');
  }
  const res = await fetch(`http://${addr}/exa.language_server_pb.LanguageServerService/${method}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-codeium-csrf-token': token,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`LS RPC ${method} returned HTTP ${res.status}`);
  }
  return res.json();
}

function normalizeFraction(rawQuota) {
  if (typeof rawQuota?.remainingFraction === 'number') {
    return Math.max(0, Math.min(1, rawQuota.remainingFraction));
  }
  if (rawQuota?.resetTime && Date.parse(rawQuota.resetTime) > Date.now()) {
    return 0;
  }
  return 1;
}

app.page('/', () => readFileSync(join(__dirname, 'index.html'), 'utf-8'));

app.api('/api/quotas', async () => {
  try {
    try {
      const currentServerMtime = Math.floor(statSync(SELF_PATH).mtimeMs);
      if (START_SERVER_MTIME && currentServerMtime && currentServerMtime !== START_SERVER_MTIME) {
        setTimeout(() => process.exit(0), 150);
      }
    } catch {}

    const [summaryData, modelData, userData] = await Promise.all([
      callLsRpc('RetrieveUserQuotaSummary', {}).catch(() => null),
      callLsRpc('GetCascadeModelConfigData', {}).catch(() => null),
      callLsRpc('GetUserStatus', {}).catch(() => null),
    ]);

    if (!summaryData && !modelData && !userData) {
      throw new Error('Nenhuma resposta obtida do Language Server');
    }

    let uiVersion = 0;
    try {
      uiVersion = Math.floor(statSync(join(__dirname, 'index.html')).mtimeMs);
    } catch {
      uiVersion = 0;
    }

    const rawGroups = summaryData?.response?.groups || summaryData?.groups || [];
    const quotaGroups = rawGroups.map((g, idx) => ({
      id:
        String(g?.displayName || `group_${idx}`)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') || `group_${idx}`,
      displayName: g?.displayName || 'Modelos',
      description: g?.description || '',
      buckets: Array.isArray(g?.buckets)
        ? g.buckets.map((b) => ({
            bucketId: b?.bucketId || '',
            displayName: b?.displayName || '',
            description: b?.description || '',
            window: b?.window || '',
            remainingFraction: normalizeFraction(b),
            resetTime: b?.resetTime || null,
          }))
        : [],
    }));

    const userConfigs = userData?.userStatus?.cascadeModelConfigData?.clientModelConfigs || [];
    const userByLabel = new Map();
    for (const item of userConfigs) {
      if (item?.label) {
        userByLabel.set(item.label, item);
      }
    }

    const rawConfigs =
      (modelData?.clientModelConfigs?.length ? modelData.clientModelConfigs : null) ||
      userConfigs;

    const models = [];
    const lockedModels = [];

    for (const m of rawConfigs) {
      if (!m) continue;
      const extra = userByLabel.get(m.label) || {};
      const tag = m.tagTitle || extra.tagTitle || '';
      const tagDescription = m.tagDescription || extra.tagDescription || '';
      const quota = m.quotaInfo || extra.quotaInfo;

      if (m.disabled || tag === 'Unavailable') {
        lockedModels.push({
          id: extra.modelId || m.modelOrAlias?.model || '',
          label: m.label || 'Modelo',
          tag,
          tagDescription,
        });
        continue;
      }

      const hasQuotaInfo = Boolean(
        quota && (typeof quota.remainingFraction === 'number' || quota.resetTime)
      );

      models.push({
        id: extra.modelId || m.modelOrAlias?.model || '',
        label: m.label || 'Modelo',
        tag,
        tagDescription,
        hasQuotaInfo,
        remainingFraction: hasQuotaInfo ? normalizeFraction(quota) : 1,
        resetTime: quota?.resetTime || null,
      });
    }

    const planName = userData?.userStatus?.planStatus?.planInfo?.planName || 'Pro';
    const tierName = userData?.userStatus?.userTier?.name || '';
    const userName = userData?.userStatus?.name || '';

    return {
      ok: true,
      version: 5,
      uiVersion,
      updatedAt: new Date().toISOString(),
      planName,
      tierName,
      userName,
      quotaSummaryDescription: summaryData?.response?.description || '',
      quotaGroups,
      models,
      lockedModels,
    };
  } catch (err) {
    return {
      ok: false,
      version: 5,
      error: String(err?.message || err),
      updatedAt: new Date().toISOString(),
      quotaGroups: [],
      models: [],
      lockedModels: [],
    };
  }
}, 'GET');

app.run();
