// Regenerate the static archive and the Research list. No upload or server required.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const home = resolve(root, 'index.html');
const index = readFileSync(home, 'utf8');
const { baseURL, papers } = JSON.parse(readFileSync(resolve(root, 'preprints/catalog.json'), 'utf8'));
const esc = x => String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const url = path => esc(new URL(path, baseURL).href);
const date = day => new Date(day).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const anchor = (href, label) => `<a href="${esc(href)}">${esc(label)}</a>`;
const outputs = new Map();
const entries = [];
function check(ok, detail) {
  if (!ok) throw new Error(detail);
}
const between = /(<!-- preprints:start -->)[\s\S]*?(<!-- preprints:end -->)/;
check(between.test(index), 'Missing preprint list in index.html');
const header = index.match(/<header class="masthead">[\s\S]*?<\/header>/)[0]
  .replaceAll('href="#','href="../../#')
  .replace('href="../../#work"', 'href="../../#work" aria-current="page"');

for (const paper of papers) {
  const { slug, authors, versions, code, kind = 'Preprint' } = paper;
  check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug), 'Invalid paper slug');
  const dir = `preprints/${slug}/`;
  check(!outputs.has(dir+'index.html') && authors?.length && versions?.length, 'Check metadata for '+slug);
  if (code) check(/^https:\/\//.test(code), 'Use HTTPS for code links');
  const records = versions.map((v, i) => {
    const id = 'v'+(i+1);
    const pdf = id+'.pdf';
    const bib = id+'.bib';
    check(v.title && v.summary && v.date && new Date(v.date).toISOString().slice(0,10) === v.date, 'Check '+dir+id);
    check(!i || versions[i-1].date <= v.date, 'Versions must be in date order');
    if (v.demo) check(index.includes(`id="${v.demo}"`) && /^[a-z0-9-]+$/.test(v.demo), 'Unknown demo');
    if (v.thread) check(/^https:\/\//.test(v.thread), 'Use HTTPS for posts');
    const bytes = readFileSync(resolve(root, dir, pdf));
    check(bytes.toString('ascii',0,5) === '%PDF-' && bytes.slice(-1024).includes('%%EOF'), 'Invalid PDF '+dir+pdf);
    const tex = str => str.replace(/[&%_$#{}]/g, '\\$&').replaceAll('’',"'");
    outputs.set(dir+bib, `@misc{${slug}-${id},
  title = {{${tex(v.title)}}},
  author = {${tex(authors.join(' and '))}},
  year = {${v.date.slice(0,4)}},
  note = {${tex(kind)}, ${id}, ${v.date}},${v.doi ? '\n  doi = {'+v.doi+'},' : ''}
  url = {${new URL(dir+pdf,baseURL).href}}
}
`);
    return { ...v, id, pdf, bib };
  }).reverse();

  const latest = records[0];
  entries.push({ day: latest.date, html: `        <li>
          <a href="${dir}" class="entry">${esc(latest.title)}</a>
          <p>${esc(latest.summary)}</p>
          <div class="references">
            <time datetime="${latest.date}">${date(latest.date)}</time>
            ${anchor(dir+latest.pdf, 'PDF')} ${anchor(dir, records.length > 1 ? 'Versions & citation' : 'Citation')}
            ${latest.demo ? anchor('#'+latest.demo, 'Interactive notes') : ''}${code ? ' '+anchor(code,'Code') : ''}
          </div>
        </li>` });
  const sections = records.map((v, i) => `      <section id="${v.id}">
        ${i ? `<h2>${esc(v.title)}</h2>` : ''}
        <p class="byline">${esc(authors.join(', '))} · <time datetime="${v.date}">${date(v.date)}</time> · ${esc(kind)} ${v.id}${v.pages ? ' · '+Number(v.pages)+' pages' : ''}</p>
        <div class="references">
          ${anchor(v.pdf, 'Read PDF')} ${anchor(v.bib, 'BibTeX')}${v.demo ? ' '+anchor('../../#'+v.demo, 'Interactive notes') : ''}${code ? ' '+anchor(code,'Code') : ''}${v.thread ? ' '+anchor(v.thread,'Thread') : ''}
        </div>
        <p>${esc(v.summary)}</p>${v.doi ? `
        <p class="doi">DOI ${anchor('https://doi.org/'+v.doi, v.doi)}</p>` : ''}
      </section>`).join('\n      <p class="earlier">Earlier version</p>\n');

  outputs.set(dir+'index.html', `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(latest.title)} · ${esc(authors.join(', '))}</title>
<meta name="theme-color" content="#fdfcf9">
<script src="../../js/lights.js"></script>
<meta name="description" content="${esc(latest.summary)}">
<meta name="citation_title" content="${esc(latest.title)}">
${authors.map(a=>`<meta name="citation_author" content="${esc(a)}">`).join('\n')}
<meta name="citation_publication_date" content="${latest.date.replaceAll('-','/')}">
<meta name="citation_pdf_url" content="${url(dir+latest.pdf)}">
<link rel="canonical" href="${url(dir)}">
<link rel="icon" href="../../assets/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="../../css/site.css">
</head>
<body>
<div class="portfolio">
  ${header}
  <main class="chapter manuscript prose">
    <h1>${esc(latest.title)}</h1>
${sections}
    <p class="return"><a href="../../#work">← All preprints</a></p>
  </main>
</div>
</body>
</html>
`);
}
const items = entries.sort((a,b)=>b.day.localeCompare(a.day)).map(e=>e.html).join('\n');
outputs.set('index.html', index.replace(between, (_, start, end)=>start+'\n'+items+'\n        '+end));
for (const [file, content] of outputs) writeFileSync(resolve(root,file),content);
console.log('Updated '+entries.length+' preprint pages and the research index.');
