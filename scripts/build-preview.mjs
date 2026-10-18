import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const postsDirectory = path.join(projectRoot, 'content', 'posts');
const tagsDirectory = path.join(projectRoot, 'content', 'tags');
const typesPath = path.join(projectRoot, 'content', 'types.json');
const indexPath = path.join(projectRoot, 'index.html');
const outputArgumentIndex = process.argv.indexOf('--out-dir');
const outputDirectoryName = outputArgumentIndex >= 0 ? process.argv[outputArgumentIndex + 1] : '_preview';
if (!outputDirectoryName || outputDirectoryName.startsWith('-')) {
  throw new Error('--out-dirには出力先ディレクトリを指定してください。');
}
const outputDirectory = path.resolve(projectRoot, outputDirectoryName);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function renderParagraph(text) {
  return `<p>${escapeHtml(text).replace(/\r?\n/g, '<br>')}</p>`;
}

function renderBlock(block) {
  if (block.type === 'paragraph') return renderParagraph(block.text);
  throw new Error(`未対応の本文ブロックです: ${block.type}`);
}

function renderBody(blocks) {
  return blocks.map((block) => {
    if (block.type === 'image') {
      return `      <figure class="trip-photo">\n        <img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}" width="2160" height="2880"${block === blocks[0] ? ' fetchpriority="high"' : ''}>\n        <figcaption>${escapeHtml(block.caption)}</figcaption>\n      </figure>`;
    }

    if (block.type === 'section') {
      return `      <section class="trip-story">\n        <h2>${escapeHtml(block.heading)}</h2>\n${block.blocks.map(renderBlock).map((html) => `        ${html}`).join('\n')}\n      </section>`;
    }

    throw new Error(`未対応の本文ブロックです: ${block.type}`);
  }).join('\n');
}

function getTypeBadge(post, typesById) {
  const typeDefinition = typesById.get(post.type);
  const typeLabel = typeDefinition?.label ?? post.type.toUpperCase();
  const badgeValues = (typeDefinition?.badgeFields ?? [])
    .map((fieldName) => {
      const value = post.typeData?.[fieldName];
      if (value === null || value === undefined || value === '') return null;
      const fieldDefinition = typeDefinition.fields.find((field) => field.name === fieldName);
      if (fieldDefinition?.type === 'number' && typeof value === 'number') return String(value).padStart(2, '0');
      return String(value).toUpperCase();
    })
    .filter(Boolean);
  const typeBadge = typeLabel + (badgeValues.length > 0
    ? ` ${badgeValues[0]}${badgeValues.slice(1).map((value) => ` · ${value}`).join('')}`
    : '');
  return typeBadge;
}

function renderPost(post, tagsById, typesById) {
  const tagMarkup = post.tags.map((tagId) => {
    const tag = tagsById.get(tagId);
    if (!tag) throw new Error(`記事「${post.id}」が未定義のタグを参照しています: ${tagId}`);
    return `<span>${escapeHtml(tag.label)}</span>`;
  }).join('');
  const typeBadge = getTypeBadge(post, typesById);

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${escapeHtml(post.summary)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="style.css">
  <title>${escapeHtml(post.title)}｜HobbyStacks</title>
</head>
<body>
  <header class="site-header">
    <a href="index.html" class="logo">
      <img src="img/HobbyStacksロゴ.png" alt="HobbyStacksロゴ" class="logo-img">
      <span class="logo-text">HobbyStacks</span>
    </a>
    <nav class="nav-menu" aria-label="メインメニュー">
      <a href="index.html#about">About</a>
      <a href="index.html#travel">Travel</a>
    </nav>
  </header>

  <main class="trip-page">
    <nav class="trip-breadcrumb" aria-label="パンくずリスト">
      <a href="index.html">ホーム</a><span aria-hidden="true"> / </span>
      <a href="index.html#travel">旅行記</a><span aria-hidden="true"> / </span>
      <span aria-current="page">${escapeHtml(post.title)}</span>
    </nav>

    <article>
      <header class="trip-heading">
        <p class="section-label">${escapeHtml(typeBadge)}</p>
        <h1>${escapeHtml(post.title)}</h1>
        <p class="trip-lead">${escapeHtml(post.summary)}</p>
        <div class="trip-tags">${tagMarkup}</div>
      </header>

${renderBody(post.body)}

      <a href="index.html#travel" class="trip-back">← 旅行記一覧に戻る</a>
    </article>
  </main>

  <footer class="trip-footer"><a href="index.html">HobbyStacks</a><p>© Takosannetworks</p><p>旅の思い出を、ひとつずつ積み重ねる。</p></footer>
</body>
</html>
`;
}

function renderArticleCard(post, tagsById, typesById) {
  const ready = post.pageReady !== false && post.body.length > 0;
  const title = post.listTitle ?? post.title;
  const tagLabels = post.tags.map((tagId) => {
    const tag = tagsById.get(tagId);
    if (!tag) throw new Error(`記事「${post.id}」が未定義のタグを参照しています: ${tagId}`);
    return tag.label;
  });
  const typeLabel = typesById.get(post.type)?.label ?? post.type.toUpperCase();
  const link = ready
    ? `<a href="${escapeHtml(post.slug)}.html" class="travel-link">記事を読む <span aria-hidden="true">→</span></a>`
    : '<span class="travel-link travel-link-pending">記事ページ準備中</span>';

  return `          <article class="travel-item" data-type="${escapeHtml(post.type)}" data-tags="${escapeHtml(post.tags.join(' '))}">
            <div class="travel-item-image">
              <img src="${escapeHtml(post.coverImage)}" alt="${escapeHtml(post.coverAlt ?? title)}">
              <span class="travel-number">${escapeHtml(getTypeBadge(post, typesById))}</span>
            </div>
            <div class="travel-item-body">
              <div class="travel-meta"><span>${escapeHtml(typeLabel)}</span><span>${tagLabels.map(escapeHtml).join(' · ') || 'タグなし'}</span></div>
              <h3>${escapeHtml(title)}</h3>
              <p>${escapeHtml(post.summary)}</p>
              ${link}
            </div>
          </article>`;
}

function renderArticleSection(posts, tagsById, typesById) {
  const usedTagIds = new Set(posts.flatMap((post) => post.tags));
  const typeOptions = [...typesById.values()].map((type) =>
    `            <option value="${escapeHtml(type.id)}">${escapeHtml(type.label)}</option>`).join('\n');
  const tagOptions = [...usedTagIds].map((tagId) => {
    const tag = tagsById.get(tagId);
    if (!tag) throw new Error(`未定義のタグです: ${tagId}`);
    return `            <option value="${escapeHtml(tag.id)}">${escapeHtml(tag.label)}</option>`;
  }).join('\n');
  const cards = posts.map((post) => renderArticleCard(post, tagsById, typesById)).join('\n');

  return `<section class="travel" id="travel">
      <div class="travel-content">
        <p class="section-label">ARTICLES</p>
        <h2>旅行記・BLOG</h2>
        <p class="travel-description">旅の記録や日々の出来事を、写真とともに。</p>
        <div class="article-filters" aria-label="記事の絞り込み">
          <label for="article-type-filter">種別</label>
          <select id="article-type-filter">
            <option value="">すべて</option>
${typeOptions}
          </select>
          <label for="article-tag-filter">タグ</label>
          <select id="article-tag-filter">
            <option value="">すべて</option>
${tagOptions}
          </select>
        </div>
        <p class="article-result-count" id="article-result-count" role="status"></p>
        <div class="travel-list" id="article-list">
${cards}
        </div>
        <p class="article-empty" id="article-empty" hidden>条件に合う記事はありません。</p>
      </div>
    </section>`;
}

async function renderGeneratedIndex(posts, tagsById, typesById) {
  const source = await readFile(indexPath, 'utf8');
  const travelSection = /<section class="travel" id="travel">[\s\S]*?<\/section>/;
  if (!travelSection.test(source)) throw new Error('index.htmlに旅行記一覧セクションがありません。');
  const withGeneratedList = source.replace(travelSection, renderArticleSection(posts, tagsById, typesById));
  const filterScript = [
    '<script>',
    "  const typeFilter = document.querySelector('#article-type-filter');",
    "  const tagFilter = document.querySelector('#article-tag-filter');",
    "  const articleCards = [...document.querySelectorAll('#article-list .travel-item')];",
    "  const resultCount = document.querySelector('#article-result-count');",
    "  const emptyMessage = document.querySelector('#article-empty');",
    '  function filterArticles() {',
    '    let visibleCount = 0;',
    '    for (const card of articleCards) {',
    '      const typeMatches = !typeFilter.value || card.dataset.type === typeFilter.value;',
    "      const tagMatches = !tagFilter.value || card.dataset.tags.split(' ').includes(tagFilter.value);",
    '      card.hidden = !(typeMatches && tagMatches);',
    '      if (!card.hidden) visibleCount += 1;',
    '    }',
    "    resultCount.textContent = visibleCount + '件の記事';",
    '    emptyMessage.hidden = visibleCount !== 0;',
    '  }',
    "  typeFilter.addEventListener('change', filterArticles);",
    "  tagFilter.addEventListener('change', filterArticles);",
    '  filterArticles();',
    '</script>'
  ].join('\n');
  return withGeneratedList.replace('</body>', `${filterScript}\n</body>`);
}

const tagFiles = (await readdir(tagsDirectory)).filter((name) => name.endsWith('.json')).sort();
const tags = await Promise.all(tagFiles.map(async (filename) =>
  JSON.parse(await readFile(path.join(tagsDirectory, filename), 'utf8'))
));
const tagsById = new Map(tags.map((tag) => [tag.id, tag]));
const typeDefinitions = JSON.parse(await readFile(typesPath, 'utf8'));
const typesById = new Map(typeDefinitions.map((type) => [type.id, type]));
const filenames = (await readdir(postsDirectory)).filter((name) => name.endsWith('.json')).sort();
const posts = await Promise.all(filenames.map(async (filename) => {
  const post = JSON.parse(await readFile(path.join(postsDirectory, filename), 'utf8'));
  // CMSでは未選択の任意タグが省略またはnullで保存される。
  post.tags ??= [];
  if (!Array.isArray(post.tags)) throw new Error(`タグが配列ではありません: ${filename}`);
  return post;
}));

const publishedPosts = posts.filter((post) => post.status === 'published');
publishedPosts.sort((left, right) => (left.listOrder ?? Number.MAX_SAFE_INTEGER) - (right.listOrder ?? Number.MAX_SAFE_INTEGER));
const slugs = new Set();
for (const post of publishedPosts) {
  if (!post.slug || slugs.has(post.slug)) throw new Error(`slugが空か重複しています: ${post.slug}`);
  slugs.add(post.slug);
  if (!Array.isArray(post.body)) throw new Error(`本文が配列ではありません: ${post.id}`);
  if (!post.type || !typesById.has(post.type)) throw new Error(`未定義の記事種別です: ${post.type}`);
}

await mkdir(outputDirectory, { recursive: true });
for (const post of publishedPosts) {
  for (const tagId of post.tags) {
    if (!tagsById.has(tagId)) throw new Error(`記事「${post.id}」が未定義のタグを参照しています: ${tagId}`);
  }
  if (post.body.length > 0 && post.pageReady !== false) {
    const html = renderPost(post, tagsById, typesById);
    await writeFile(path.join(outputDirectory, `${post.slug}.html`), html, 'utf8');
  }
}
await writeFile(path.join(outputDirectory, 'index.html'), await renderGeneratedIndex(publishedPosts, tagsById, typesById), 'utf8');
await cp(path.join(projectRoot, 'img'), path.join(outputDirectory, 'img'), { recursive: true, force: true });
await cp(path.join(projectRoot, 'style.css'), path.join(outputDirectory, 'style.css'), { force: true });
await cp(path.join(projectRoot, 'admin'), path.join(outputDirectory, 'admin'), { recursive: true, force: true });
try {
  await cp(path.join(projectRoot, 'CNAME'), path.join(outputDirectory, 'CNAME'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
console.log(`${publishedPosts.length}件の記事を ${path.relative(projectRoot, outputDirectory)} に生成しました。`);
