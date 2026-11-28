// Builds the static site search index (https://pagefind.app) from the
// rendered markdown pages (see renderManual.sh). The index is written to
// src/assets/pagefind and loaded by the search box in the header.
//
// The site is rendered in the browser, so pagefind can't crawl the build
// output. Instead every page template is indexed under the route it is
// served at.
import { readFile } from 'node:fs/promises';
import * as pagefind from 'pagefind';

const pagesDir = 'src/app/components/pages';
const outputPath = 'src/assets/pagefind';

const pages = [
    { file: 'manual.html', url: '/manual', title: 'Manual' },
    { file: 'getting-started.html', url: '/getting-started', title: 'Getting Started' },
    { file: 'visual-studio-code-extension.html', url: '/code-extension', title: 'Visual Studio Code Extension' },
    { file: 'werckmeister-vst.html', url: '/vst', title: 'Werckmeister VST' },
];

const { index, errors } = await pagefind.createIndex({ forceLanguage: 'en' });
if (errors.length) {
    throw new Error(errors.join('\n'));
}

for (const page of pages) {
    const body = await readFile(`${pagesDir}/${page.file}`, 'utf-8');
    const content = `<html lang="en"><head><title>${page.title}</title></head><body>${body}</body></html>`;
    const result = await index.addHTMLFile({ url: page.url, content });
    if (result.errors.length) {
        throw new Error(`${page.file}: ${result.errors.join('\n')}`);
    }
    console.log(`indexed ${page.url} (${result.file.meta.title})`);
}

const written = await index.writeFiles({ outputPath });
if (written.errors.length) {
    throw new Error(written.errors.join('\n'));
}
console.log(`search index written to ${outputPath}`);
await pagefind.close();
