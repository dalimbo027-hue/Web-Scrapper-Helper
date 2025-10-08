const urlForm = document.getElementById('urlForm');
const pageUrlInput = document.getElementById('pageUrl');
const optionsCard = document.getElementById('optionsCard');
const optionsForm = document.getElementById('optionsForm');
const resultsCard = document.getElementById('resultsCard');
const resultsDiv = document.getElementById('results');
const alertDiv = document.getElementById('alert');
const customSelectorInput = document.getElementById('customSelector');

let fetchedDoc = null;

function showAlert(msg) {
  alertDiv.innerHTML = msg;
  alertDiv.style.display = 'block';
  setTimeout(() => { alertDiv.style.display = 'none'; }, 3200);
}

// List of public CORS proxies (order matters: try best/fastest first)
const corsProxies = [
  url => `https://corsproxy.io/?${encodeURIComponent(url)}`,
  url => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  url => `https://thingproxy.freeboard.io/fetch/${encodeURIComponent(url)}`
];

// Try fetching using proxies in sequence
async function fetchWithProxies(url) {
  let lastError = null;
  for (const proxy of corsProxies) {
    try {
      const response = await fetch(proxy(url));
      if (!response.ok) throw new Error(`Proxy returned ${response.status}`);
      const html = await response.text();
      // Try parsing to make sure it's valid HTML
      const doc = new DOMParser().parseFromString(html, 'text/html');
      if (!doc || !doc.documentElement) throw new Error('DOM parse failed');
      return doc;
    } catch (err) {
      lastError = err;
      // Try next proxy
    }
  }
  throw lastError || new Error('All proxies failed');
}

urlForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  optionsCard.style.display = 'none';
  resultsCard.style.display = 'none';
  showAlert('Fetching page...');
  const url = pageUrlInput.value.trim();
  if (!url) {
    showAlert('Please enter a valid URL.');
    return;
  }
  try {
    fetchedDoc = await fetchWithProxies(url);
    optionsCard.style.display = 'block';
    alertDiv.style.display = 'none';
    autoCheckOptions(fetchedDoc);
  } catch (err) {
    showAlert('Failed to fetch or parse the page from all proxies.<br>Error: ' + err.message);
    fetchedDoc = null;
  }
});

// Optionally auto-check options if present in page
function autoCheckOptions(doc) {
  optionsForm.querySelectorAll('input[type=checkbox]').forEach(box => {
    if (box.value === "title" && doc.title) box.checked = true;
    else if (box.value === "meta" && doc.querySelector("meta[name=description]")) box.checked = true;
    else if (["h1","h2","h3"].includes(box.value) && doc.querySelector(box.value)) box.checked = true;
    else if (box.value === "images" && doc.images.length) box.checked = false;
    else if (box.value === "links" && doc.links.length) box.checked = false;
    else if (box.value === "paragraphs" && doc.querySelector("p")) box.checked = false;
    else box.checked = false;
  });
}

optionsForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!fetchedDoc) {
    showAlert('No page loaded.');
    return;
  }
  const selected = Array.from(optionsForm.querySelectorAll('input[name="scrapeOpts"]:checked')).map(i => i.value);
  const customSel = customSelectorInput.value.trim();
  if (selected.length === 0 && !customSel) {
    showAlert('Please select at least one option or enter a custom selector.');
    return;
  }
  let output = "";
  if (selected.includes('title')) {
    output += `\n<strong>Page Title:</strong>\n${fetchedDoc.title}\n\n`;
  }
  if (selected.includes('meta')) {
    const meta = fetchedDoc.querySelector('meta[name=description]');
    output += `<strong>Meta Description:</strong>\n${meta ? meta.content : '(Not found)'}\n\n`;
  }
  if (selected.includes('h1')) {
    const h1s = fetchedDoc.querySelectorAll('h1');
    output += `<strong>All H1 Headings:</strong>\n${[...h1s].map(h=>h.textContent.trim()).join('\n') || '(None)'}\n\n`;
  }
  if (selected.includes('h2')) {
    const h2s = fetchedDoc.querySelectorAll('h2');
    output += `<strong>All H2 Headings:</strong>\n${[...h2s].map(h=>h.textContent.trim()).join('\n') || '(None)'}\n\n`;
  }
  if (selected.includes('h3')) {
    const h3s = fetchedDoc.querySelectorAll('h3');
    output += `<strong>All H3 Headings:</strong>\n${[...h3s].map(h=>h.textContent.trim()).join('\n') || '(None)'}\n\n`;
  }
  if (selected.includes('images')) {
    const imgs = fetchedDoc.querySelectorAll('img');
    output += `<strong>All Images (src, alt):</strong>\n`;
    output += [...imgs].map(img => `${img.src} [alt: ${img.alt}]`).join('\n') || '(None)';
    output += `\n\n`;
  }
  if (selected.includes('links')) {
    const links = fetchedDoc.querySelectorAll('a[href]');
    output += `<strong>All Links (href, text):</strong>\n`;
    output += [...links].map(a => `${a.href} [${a.textContent.trim().slice(0,60)}]`).join('\n') || '(None)';
    output += `\n\n`;
  }
  if (selected.includes('paragraphs')) {
    const ps = fetchedDoc.querySelectorAll('p');
    output += `<strong>All Paragraphs:</strong>\n`;
    output += [...ps].map(p => p.textContent.trim()).join('\n\n') || '(None)';
    output += `\n\n`;
  }
  if (customSel) {
    const els = fetchedDoc.querySelectorAll(customSel);
    output += `<strong>Custom (“${customSel}”):</strong>\n`;
    output += [...els].map(el => el.outerHTML).join('\n\n') || '(None)';
    output += `\n\n`;
  }
  resultsDiv.innerHTML = output.replace(/\n/g, '<br>');
  resultsCard.style.display = 'block';
});