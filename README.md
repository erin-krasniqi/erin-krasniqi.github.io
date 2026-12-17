# Erin Krasniqi

The homepage and articles are static HTML. The site is published from the root of this repository. Text, citations, the figure and PDFs are on the site itself. The only JavaScript on the homepage handles old bookmarks. For a local preview, start a static web server here, for example `python -m http.server 4173 --bind 127.0.0.1`.

## Add an article

1. Make a directory such as `articles/short-name/`. Put the finished PDF in it as `v1.pdf`.
2. Add an object to the `papers` array in `articles/catalog.json`. A minimal example is below.
3. Run `node tools/articles.mjs`. This regenerates the list in `index.html`, each article page and its BibTeX files.
4. Preview and publish the updated homepage and article files together. Keep drafts and private notes outside the repository.

```json
{
  "slug": "short-name",
  "authors": ["Erin Krasniqi"],
  "versions": [
    {
      "date": "2026-12-17",
      "title": "Article title",
      "summary": "A short abstract."
    }
  ]
}
```

For a revision, retain the earlier files, add `v2.pdf`, append a second version to the array and run the generator again. Version numbers follow array order. No registration or external deposit is necessary.

Optional fields include `code` and `repositoryLabel` on the article and `pages`, `abstract`, `contributions` and `note` on the version. A note names a public HTML fragment in `tools/notes/`, without its extension. To reproduce the mathematical figure, run `node tools/figure.mjs`. The two legacy directories under `preprints/` preserve existing links. New articles go only in `articles/`.

## Update the profile

Edit `index.html` outside the generated article markers. Styles are in `css/site.css`. The site uses system fonts and has no package dependencies. The public URL in `articles/catalog.json` determines the canonical URLs in article metadata and BibTeX.
