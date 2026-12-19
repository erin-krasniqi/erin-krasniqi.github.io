// Generate static HTML and BibTeX. Nothing is uploaded.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => readFileSync(resolve(root, name), 'utf8').replaceAll('\r\n','\n');
const {baseURL,papers} = JSON.parse(read('articles/catalog.json'));
const index = read('index.html');
const between = /(<!-- articles:start -->)[\s\S]*?(<!-- articles:end -->)/;
assert(between.test(index), 'Missing articles markers in index.html');
const outputs = new Map();
const entries = [];
const safeName = value => typeof value === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const esc = x => String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const href = path => new URL(path,baseURL).href;
const link = (path,text) => `<a href="${esc(path)}">${esc(text)}</a>`;
const date = day => new Date(day).toLocaleDateString('en-GB', {dateStyle:'long',timeZone:'UTC'});
const when = day => `<time datetime="${day}">${date(day)}</time>`;
const tex = s => s.replace(/[&%_$#{}]/g,'\\$&').replaceAll('’',"'");
const paragraphs = s => s.split('\n\n').map(p=>`<p>${esc(p)}</p>`).join('\n');
const slugKey = slug => `articles/${slug}/`;
for (const {slug, authors, versions, code, repositoryLabel} of papers) {
  assert(safeName(slug), 'Choose a unique lowercase slug');
  const dir = slugKey(slug);
  assert(!outputs.has(dir+'index.html') && authors?.length && versions?.length,'Check '+slug);
  if (code) assert(/^https:\/\//.test(code),'Use HTTPS for repository URLs');
  const records = versions.map((v,i) => {
    const id = 'v'+(i+1), pdf = id+'.pdf', bib = id+'.bib';
    assert(v.title && v.summary && /^\d{4}-\d{2}-\d{2}$/.test(v.date) &&
      new Date(v.date).toISOString().slice(0,10)===v.date,'Check metadata in '+slug);
    assert(!i || versions[i-1].date<=v.date, 'Versions must be in date order');
    const bytes = readFileSync(resolve(root,dir+pdf));
    assert(bytes.toString('ascii',0,5)==='%PDF-' && bytes.slice(-1024).includes('%%EOF'),'Invalid PDF '+dir+pdf);
    let note = '';
    if (v.note) {
      assert(safeName(v.note), 'Invalid article note');
      note = read('tools/notes/'+v.note+'.html').trim();
    }
    outputs.set(dir+bib,`@misc{${slug}-${id},
  title = {{${tex(v.title)}}},
  author = {${authors.map(tex).join(' and ')}},
  year = {${v.date.slice(0,4)}},
  note = {Author-hosted article, ${id}, ${v.date}},
  url = {${href(dir+pdf)}}
}
`);
    return {...v,id,pdf,bib,note};
  }).reverse();
  const [latest,...older] = records;
  const repo = code ? link(code,repositoryLabel || 'Repository') : '';
  const article = `      <li>
        <h3>${link(dir,latest.title)}</h3>
        ${authors.length>1?`<p class="authors">${esc(authors.join(', '))}</p>`:''}
        <div class="resources">${when(latest.date)} ${link(dir+latest.pdf,'PDF')} ${link(dir+latest.bib,'BibTeX')} ${repo}${older.length?' '+link(dir+'#versions','Versions'):''}</div>
      </li>`;
  entries.push({day:latest.date,html:article.replace(/\n +\n/g,'\n')});
  const history = older.map(v=>`<section class="previous" id="${v.id}">
  <h3>${esc(v.title)}</h3>
  <p class="byline">${when(v.date)} · ${v.id}</p>
  <div class="resources">${link(v.pdf,'PDF')} ${link(v.bib,'BibTeX')}</div>
  ${paragraphs(v.summary)}
</section>`).join('\n');
  outputs.set(dir+'index.html',`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(latest.title)} · ${esc(authors.join(', '))}</title>
<meta name="description" content="${esc(latest.summary)}">
<meta name="citation_title" content="${esc(latest.title)}">
${authors.map(a=>`<meta name="citation_author" content="${esc(a)}">`).join('\n')}
<meta name="citation_publication_date" content="${latest.date.replaceAll('-','/')}">
<meta name="citation_pdf_url" content="${esc(href(dir+latest.pdf))}">
<link rel="canonical" href="${esc(href(dir))}">
<link rel="icon" href="../../assets/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="../../css/site.css">
<script defer src="../../js/analytics.js"></script>
</head>
<body>
<main class="article-page">
  <nav><a href="../../">Erin Krasniqi</a><a href="../../#articles">All articles</a></nav>
  <article id="${latest.id}">
    <h1>${esc(latest.title)}</h1>
    <p class="byline">${esc(authors.join(', '))} · ${when(latest.date)} · ${latest.id}${latest.pages?' · '+Number(latest.pages)+' pages':''}</p>
    <div class="resources">${link(latest.pdf,'Read PDF')} ${link(latest.bib,'BibTeX')} ${repo}${older.length?' '+link('#versions','Versions'):''}</div>
    ${paragraphs(latest.abstract || latest.summary)}
    ${latest.note}
    ${latest.contributions?`<h2>How I worked on this</h2>\n    ${paragraphs(latest.contributions)}`:''}
  </article>
  ${history?`<section id="versions"><h2>Earlier versions</h2>\n${history}\n  </section>`:''}
  <footer><a href="../../#articles">← All articles</a><small style="display:block;text-align:center;margin-top:1rem;color:#555">Cookie-free analytics by <a href="https://www.goatcounter.com/help/privacy">GoatCounter</a></small></footer>
</main>
</body>
</html>
`);
  // Preserve citations and bookmarks issued before the change of address.
  const alias = 'preprints/'+slug+'/';
  if (existsSync(resolve(root,alias+'index.html'))) {
    outputs.set(alias+'index.html',`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(latest.title)} · Erin Krasniqi</title>
<link rel="canonical" href="${esc(href(dir))}">
<script>location.replace('../../${dir}' + location.hash)</script>
<meta http-equiv="refresh" content="0; url=../../${dir}">
</head><body><p>${link('../../'+dir,latest.title)}</p></body></html>
`);
    for (const v of records) {
      if (!existsSync(resolve(root,alias+v.pdf))) continue;
      assert(readFileSync(resolve(root,alias+v.pdf)).equals(readFileSync(resolve(root,dir+v.pdf))),'Revision replaced an existing PDF');
      outputs.set(alias+v.bib,outputs.get(dir+v.bib));
    }
  }
}
const items = entries.sort((a,b)=>b.day.localeCompare(a.day)).map(e=>e.html).join('\n');
outputs.set('index.html',index.replace(between,(_,start,end)=>start+'\n'+items+'\n      '+end));
for(const [name,contents] of outputs) writeFileSync(resolve(root,name),contents.replace(/[ \t]+$/gm,''));
console.log('Built '+papers.length+' articles.');
