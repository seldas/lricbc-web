import { SLIDE_FONT, SLIDE_H, SLIDE_W, type Slide } from '@/lib/hymns/slides';

// Draws a slide at any width: every length is a share of the slide's own width.
const inches = (value: number) => `${(value / SLIDE_W) * 100}cqw`;
const points = (value: number) => inches(value / 72);

const JUSTIFY = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;

export default function SlidePreview({ slide, label }: { slide: Slide; label: string }) {
  const { color, image } = slide.background;
  return (
    <div
      role="group"
      aria-label={label}
      className="relative w-full overflow-hidden rounded-[4px] shadow-md ring-1 ring-black/10"
      style={{
        containerType: 'inline-size',
        aspectRatio: `${SLIDE_W} / ${SLIDE_H}`,
        backgroundColor: `#${color}`,
        backgroundImage: image ? `url(${image})` : undefined,
        backgroundSize: '100% 100%',
        fontFamily: `"${SLIDE_FONT}", "PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", sans-serif`,
      }}
    >
      {slide.elements.map((el, i) => {
        const box = { position: 'absolute' as const, left: inches(el.x), top: inches(el.y), width: inches(el.w), height: inches(el.h) };
        if (el.kind === 'rect') return <div key={i} style={{ ...box, backgroundColor: `#${el.color}` }} />;
        if (el.kind === 'image') {
          // eslint-disable-next-line @next/next/no-img-element -- scales with the slide, not the page
          return <img key={i} src={el.src} alt="" style={box} />;
        }
        return (
          <div key={i} style={{ ...box, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: JUSTIFY[el.align] }}>
            {el.parts.map((part, j) => (
              <p
                key={j}
                style={{
                  margin: 0,
                  marginTop: part.before ? points(part.before) : 0,
                  fontSize: points(part.size),
                  lineHeight: 1.2,
                  color: `#${part.color}`,
                  fontWeight: part.bold ? 700 : 400,
                  textAlign: el.align,
                }}
              >
                {part.text}
              </p>
            ))}
          </div>
        );
      })}
    </div>
  );
}
