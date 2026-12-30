import { SLIDE_FONT, SLIDE_H, SLIDE_W, TEMPLATES, type Slide, type TemplateId } from './slides';

// Builds the PowerPoint file in the visitor's browser. Text stays editable.
export async function downloadPptx(slides: Slide[], templateId: TemplateId, fileName: string): Promise<void> {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'WIDE', width: SLIDE_W, height: SLIDE_H });
  pptx.layout = 'WIDE';
  pptx.theme = { headFontFace: SLIDE_FONT, bodyFontFace: SLIDE_FONT };

  // The background lives on the master, so it is stored once and can be
  // changed for every lyric slide together in PowerPoint.
  const { background } = TEMPLATES[templateId];
  pptx.defineSlideMaster({ title: 'TITLE', background: { color: 'FFFFFF' } });
  pptx.defineSlideMaster({
    title: 'LYRICS',
    background: background.image ? { path: background.image } : { color: background.color },
  });

  for (const slide of slides) {
    const page = pptx.addSlide({ masterName: slide.background === background ? 'LYRICS' : 'TITLE' });
    for (const el of slide.elements) {
      const box = { x: el.x, y: el.y, w: el.w, h: el.h };
      if (el.kind === 'image') page.addImage({ ...box, path: el.src });
      else if (el.kind === 'rect') page.addShape('rect', { ...box, fill: { color: el.color } });
      else {
        page.addText(
          el.parts.map((p, i) => ({
            text: p.text,
            options: {
              fontSize: p.size, color: p.color, bold: p.bold ?? false,
              paraSpaceBefore: p.before ?? 0, breakLine: i < el.parts.length - 1,
            },
          })),
          { ...box, align: el.align, valign: 'middle', fontFace: SLIDE_FONT, margin: 0 },
        );
      }
    }
  }
  await pptx.writeFile({ fileName });
}
