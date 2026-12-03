import { parseEvaluation } from '../core/parseEvaluation';
import type { Evaluation } from '../core/types';
import { EVALUATION_LINK } from './portal';

export async function fetchEvaluation(menu: Document): Promise<Evaluation | null> {
  const link = menu.querySelector<HTMLAnchorElement>(EVALUATION_LINK);
  if (!link) return null;
  const res = await fetch(link.href, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`Evaluation page returned ${res.status}`);
  const page = new DOMParser().parseFromString(await decode(res), 'text/html');
  const { value, warnings } = parseEvaluation(page);
  if (warnings.length) console.warn('[Curriculum Map]', warnings);
  return value;
}

async function decode(res: Response): Promise<string> {
  const charset = res.headers.get('content-type')?.match(/charset=([^;]+)/i)?.[1]?.trim() ?? 'windows-1252';
  const bytes = await res.arrayBuffer();
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
