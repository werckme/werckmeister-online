const MdCodeWerckmeisterTypeSingle = 'single';
const MdCodeWerckmeisterTypeMute = 'mute';
const {marked} = require('marked');
const _ = require('lodash');
var fs = require('fs');
const splitFilesByH1 = true;
const fileSplitSeq = '$FILE-SPLIT';
const fileNames = [];
const filePath = process.argv[2]
const outputDir = process.argv[3]
const anchorPixelOffset = 66;

if (!filePath) {
    console.log("missing input file");
    process.exit(-1);
}

if (!outputDir && splitFilesByH1) {
  console.log("missing output directory");
  process.exit(-1);
}

function normalizeFileName(text) {
  return text
    .replace(/[^a-zA-Z0-9]/g, '-')
    .toLowerCase();
}

function getLanguageMetaDataOrDefault(languageString) {
  if (!languageString) {
    return null;
  }
  let values = _(languageString.split(/\s*,\s*/))
    .map(x=>x.split(/\s*=\s*/))
    .fromPairs()
    .value();
  if (values.length === 1) {
    return languageString;
  }
  return values;
}

function getLineHeight(code) {
  const lines = _(code).countBy(x => x === '\n').value().true;
  return lines || 1;
}

const inText = fs.readFileSync(filePath).toString();

const renderer = new marked.Renderer();
const superHeading = renderer.heading.bind(renderer);
const superCode = renderer.code.bind(renderer);
const superTable = renderer.table.bind(renderer);
const superLink = renderer.link.bind(renderer);

let linkNr = 0;

renderer.link = (href, title, text) => {
  if (href.indexOf('#')<0 || href.indexOf('http') === 0) {
    return superLink(href, title, text);
  }
  var seg = href.split('#');
  // "/manual", "manual/" and "//manual" all mean the same route
  var path = seg[0].replace(/^\/+|\/+$/g, '');
  href = path ? `/${path}` : "./";
  // heading ids are generated lowercase, so the fragment must be too
  var frag = seg[1].toLowerCase();
  return `<a id="link-${linkNr++}" [routerLink]="['${href}']" fragment="${frag}">${text}</a>`
}

renderer.heading = (string, level, raw, slugger) => {
  let result = superHeading(string, level, raw, slugger);
  if (level === 1 && splitFilesByH1) {
    result = `${fileSplitSeq}
${result}
`;
    fileNames.push(normalizeFileName(string));    
  }
  return result;
};

renderer.table = (header, body) => {
  const result = superTable(header, body);
  return result
    .replace("<table>", '<table class="table table-bordered">');
}

renderer.code = (code, language, isEscaped) => {
  let languageData = getLanguageMetaDataOrDefault(language);
  const cdata = `<![CDATA[${code}]]>`;
  if (languageData && languageData.language && languageData.type != MdCodeWerckmeisterTypeMute) {
    let typeAttr = "";
    let tempoAttr = "";
    if (languageData.type === MdCodeWerckmeisterTypeSingle) {
      typeAttr='wm-type="single"'
    }
    if (languageData.tempo) {
      tempoAttr = `wm-tempo="${languageData.tempo}"`;
    }
    const buff = Buffer.from(code, 'utf-8');
    return `\n<werckmeister-snippet wm-css-url="/assets/werckmeister-snippet.css" ${typeAttr} ${tempoAttr} wm-data="${buff.toString('base64')}"></werckmeister-snippet>\n`;
  }
  return `<pre><code>${cdata}</code></pre>`;
}
// The output is used as an Angular template: `{`, `}` (interpolation,
// control flow blocks) and `@` (control flow) must not appear literally.
function escapeAngularTemplateChars(str) {
  return str
    .replace(/{/g, '&#123;')
    .replace(/}/g, '&#125;')
    .replace(/@/g, '&#64;');
}

renderer.codespan = (code) => {
  return "<code>" + escapeAngularTemplateChars(code) + "</code>";
};

renderer.text = (text) => escapeAngularTemplateChars(text);

// Set options
// `highlight` example uses `highlight.js`
marked.setOptions({
  renderer: renderer,
  pedantic: false,
  gfm: true,
  breaks: false,
  sanitize: false,
  smartLists: true,
  smartypants: false,
  xhtml: false
});

// Compile
const outText = marked(inText);
if (!splitFilesByH1) {
  console.log(outText);
  process.exit(0);
}

files = outText.split(fileSplitSeq).filter(x => x.length !== 0);

for (let idx = 0; idx < files.length; ++idx) {
  const content = `<div class="markup">${files[idx]}</div>`;
  const fileName = fileNames[idx] + '.html';
  // console.log(fileName);
  // console.log(content);
  fs.writeFileSync(`${outputDir}/${fileName}`, content);
}

// Warn about internal links whose fragment has no matching heading.
// Links to routes that are not rendered from this file (e.g. /vst) can't be checked.
function checkLinks() {
  const headingIds = {};
  files.forEach((content, idx) => {
    headingIds[fileNames[idx]] = new Set(
      [...content.matchAll(/<h[1-6][^>]*\sid="([^"]+)"/g)].map(m => m[1]));
  });
  const linkRegex = /\[routerLink\]="\['([^']*)'\]" fragment="([^"]*)">(.*?)<\/a>/g;
  let brokenCount = 0;
  files.forEach((content, idx) => {
    for (const [, href, frag, text] of content.matchAll(linkRegex)) {
      const page = href === './' ? fileNames[idx] : href.replace(/^\//, '');
      const ids = headingIds[page];
      if (!ids || ids.has(frag)) {
        continue;
      }
      console.warn(`broken link in ${fileNames[idx]}.html: ${href}#${frag} ("${text}")`);
      ++brokenCount;
    }
  });
  if (brokenCount > 0) {
    console.warn(`${brokenCount} broken link(s)`);
  }
}
checkLinks();
