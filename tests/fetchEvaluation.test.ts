import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ParseError } from '../src/core/parseCurriculum';
import { fetchEvaluation } from '../src/lib/fetchEvaluation';

const menu = (html: string) => new DOMParser().parseFromString(`<html><body>${html}</body></html>`, 'text/html');
const LINK = '<a href="https://portal.test/acad_performance/stud_cur_residency_eval.jsp">Check List</a>';

function serve(body: Uint8Array | string) {
  const fetch = vi.fn(async () => new Response(body as BodyInit, { headers: { 'content-type': 'text/html' } }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe('fetchEvaluation', () => {
  it('fetches and parses the page the menu links to', async () => {
    const fetch = serve(readFileSync(resolve(process.cwd(), 'tests/fixtures/eval_anon.html')));
    const evaluation = await fetchEvaluation(menu(LINK));
    expect(fetch).toHaveBeenCalledWith(
      'https://portal.test/acad_performance/stud_cur_residency_eval.jsp',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
    expect(evaluation?.course).toBe('BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY');
    expect(Object.keys(evaluation?.progress ?? {}).length).toBeGreaterThan(0);
  });

  it('does nothing when the menu has no evaluation link', async () => {
    const fetch = serve('');
    expect(await fetchEvaluation(menu('<a href="other.jsp">Home</a>'))).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects a page that is not an evaluation, like an expired-session login page', async () => {
    serve('<html><body><form>Login</form></body></html>');
    await expect(fetchEvaluation(menu(LINK))).rejects.toBeInstanceOf(ParseError);
  });
});
