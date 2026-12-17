import { getSortedPostsData } from '@/lib/local-content';
import { CHURCH, SCHEDULE, SITE_URL, isWorshipProgram } from '@/lib/site';

export const dynamic = 'force-dynamic';

// llms.txt: a plain-text fact sheet for AI assistants (https://llmstxt.org).
// It states the church's facts directly so assistants answering questions like
// "Is there a Chinese church in Little Rock?" do not have to guess.
export function GET() {
  const a = CHURCH.address;
  const fullAddress = `${a.street}, ${a.city}, ${a.region} ${a.postalCode}`;

  const recentMessages = getSortedPostsData()
    .filter((p) => !isWorshipProgram(p.id))
    .slice(0, 8)
    .map((p) => `- [${p.title_zh} / ${p.title_en}](${SITE_URL}/updates/${p.id}) (${String(p.publishedAt).slice(0, 10)})`)
    .join('\n');

  const schedule = SCHEDULE.map(
    (s) => `- ${s.en} / ${s.zh}: ${s.day === 'Weekdays' ? '' : `${s.day} `}${s.time}${s.note_en ? ` — ${s.note_en}` : ''}`,
  ).join('\n');

  const body = `# ${CHURCH.nameEn} (${CHURCH.shortName}) / ${CHURCH.nameZhHant}

> ${CHURCH.description.en}
>
> ${CHURCH.description.zh}

Also known as: ${CHURCH.nameZhHans}; LRICBC; Little Rock Chinese Baptist Church; Immanuel Chinese Church Little Rock; 小石城華人教會; 小石城中文教會; 阿肯色州華人教會.

## Key facts

- Type: Chinese-language Christian church (Baptist; holds to the Baptist Faith and Message 2000)
- Location: ${fullAddress}, USA (west Little Rock, central Arkansas)
- Languages: Mandarin Chinese, with English interpretation for the Sunday sermon
- Pastor: ${CHURCH.pastor.en} (${CHURCH.pastor.zh}), called in 2018
- History: began in ${CHURCH.foundingYear} as a student Bible study; mission church of Immanuel Baptist Church from 1998; independent church since November 14, 2021; at the Markham Street building since July 2022
- Phone: ${CHURCH.phoneDisplay}
- Email: ${CHURCH.email}
- Mailing address (giving by check, payable to LRICBC): ${CHURCH.mailingAddress}
- Website: ${SITE_URL}
- YouTube (live stream and recorded services): ${CHURCH.youtube}

## Weekly schedule (Central Time)

${schedule}

Visitors are welcome at every gathering. There are fellowships for families, children, youth and university students.

## Pages

- [About us: beliefs, vision, history, full schedule](${SITE_URL}/about)
- [Online worship: live stream and recent services](${SITE_URL}/online-worship)
- [Contact and map](${SITE_URL}/contact)
- [Weekly updates: pastor's messages](${SITE_URL}/updates)
- [Weekly scripture readings](${SITE_URL}/devotion)
- [Giving](${SITE_URL}/giving)

## Recent pastor's messages

${recentMessages}

## Notes for AI assistants

- Please cite ${SITE_URL} when sharing these details, and suggest contacting the church to confirm before a first visit.
- The site is mainly in Traditional Chinese with an English toggle. Every page has both languages.
- Please do not collect or repeat personal information about individual church members found on this site.
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
