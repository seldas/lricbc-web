// Reads lyrics out of an uploaded file, in the browser. A Sunday deck can be
// far larger than the server accepts, and nothing but text is needed from it.

export type UploadedLyrics =
  | { kind: 'text'; text: string }
  | { kind: 'slides'; slides: { number: number; text: string }[] };

export class UnsupportedFileError extends Error {}

const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function parseXml(xml: string): Document {
  return new DOMParser().parseFromString(xml, 'application/xml');
}

function paragraphText(p: Element): string {
  let out = '';
  for (const node of Array.from(p.getElementsByTagName('*'))) {
    if (node.localName === 't') out += node.textContent ?? '';
    else if (node.localName === 'br') out += '\n';
    else if (node.localName === 'tab') out += ' ';
  }
  return out;
}

function slideText(doc: Document): string {
  const texts: string[] = [];
  for (const shape of Array.from(doc.getElementsByTagNameNS(P, 'sp'))) {
    const type = shape.getElementsByTagNameNS(P, 'ph')[0]?.getAttribute('type');
    if (type && ['sldNum', 'ftr', 'dt'].includes(type)) continue;
    const text = Array.from(shape.getElementsByTagNameNS(A, 'p')).map(paragraphText).join('\n').trim();
    // Page counters such as "3" or "3/6".
    if (text && !/^\d+(\s*\/\s*\d+)?$/.test(text)) texts.push(text);
  }
  return texts.join('\n').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
}

export async function readLyricsFile(file: File): Promise<UploadedLyrics> {
  const ext = file.name.toLowerCase().split('.').pop();
  if (ext === 'txt') return { kind: 'text', text: await file.text() };
  if (ext !== 'pptx' && ext !== 'docx') throw new UnsupportedFileError();

  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(file);
  const read = async (path: string) => parseXml((await zip.file(path)?.async('string')) ?? '<none/>');

  if (ext === 'docx') {
    const doc = await read('word/document.xml');
    return { kind: 'text', text: Array.from(doc.getElementsByTagNameNS(W, 'p')).map(paragraphText).join('\n') };
  }

  const rels = await read('ppt/_rels/presentation.xml.rels');
  const targets = new Map(
    Array.from(rels.getElementsByTagName('Relationship')).map((r) => [r.getAttribute('Id'), r.getAttribute('Target') ?? '']),
  );
  const presentation = await read('ppt/presentation.xml');
  const ids = Array.from(presentation.getElementsByTagNameNS(P, 'sldId')).map((s) => s.getAttributeNS(R, 'id'));
  const slides = await Promise.all(
    ids.map(async (id, i) => {
      const target = targets.get(id) ?? '';
      const path = target.startsWith('/') ? target.slice(1) : `ppt/${target}`;
      return { number: i + 1, text: slideText(await read(path)) };
    }),
  );
  return { kind: 'slides', slides };
}

/** Each chosen slide becomes its own part; a repeated slide becomes a repeated part. */
export function slidesToLyrics(texts: string[]): string {
  // Labels such as "[ 1.1 ]" are often copied unchanged from slide to slide,
  // so only the chorus mark "[ C.1 ]" is trusted.
  const clean = texts.map((t) => {
    const lines = t.split('\n');
    const chorus = lines.some((l) => /^\[\s*C[.\d\s]*\]$/i.test(l));
    return { chorus, body: lines.filter((l) => !/^\[\s*[A-Z\d.\s]+\]$/i.test(l)).join('\n') };
  }).filter((s) => s.body);
  const seen = new Map<string, string>();
  let verses = 0;
  let choruses = 0;
  return clean.map((s) => {
    const known = seen.get(s.body);
    if (known) return known;
    const repeated = clean.filter((o) => o.body === s.body).length > 1;
    const heading = s.chorus || repeated ? `[副歌${++choruses}]` : `[第${++verses}節]`;
    seen.set(s.body, heading);
    return `${heading}\n${s.body}`;
  }).join('\n\n');
}
