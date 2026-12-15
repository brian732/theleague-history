// Segments forward selection to the original controls so filtering and saved preferences share one path.
const segmentIds = ['seasonPreset','competition','playerHistorySort','playerHistoryView','playerHistoryPosition','tableDensity','preferredTheme','homeSection'];
const refreshSegments = [];
for (const id of segmentIds) {
  const select = document.getElementById(id);
  const label = select.closest('label');
  const field = document.createElement('fieldset');
  field.className = 'seg-field';
  const legend = document.createElement('legend');
  legend.textContent = label.firstChild.textContent.trim();
  field.append(legend);
  const bar = document.createElement('div');
  bar.className = 'segments';
  for (const option of select.options) {
    const item = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = id + '-segment';
    radio.value = option.value;
    const title = document.createElement('span');
    title.textContent = option.textContent;
    item.append(radio,title);
    bar.append(item);
    radio.onchange = event => {
      event.stopPropagation();
      select.value = radio.value;
      select.dispatchEvent(new Event('change',{bubbles:true}));
    };
  }
  field.append(bar);
  label.after(field);
  label.classList.add('native-segment');
  const sync = () => {
    field.hidden = label.hidden || select.disabled;
    for (const radio of bar.querySelectorAll('input')) {
      radio.checked = radio.value === select.value;
      if (radio.checked && bar.offsetWidth) {
        bar.style.setProperty('--selection-x', radio.parentElement.offsetLeft + 'px');
        bar.style.setProperty('--selection-width', radio.parentElement.offsetWidth + 'px');
      }
    }
  };
  new ResizeObserver(sync).observe(bar);
  refreshSegments.push(sync);
}
function refreshInterface() {
  refreshSegments.forEach(sync => sync());
  const sample = document.getElementById('appearanceSample');
  const theme = document.getElementById('preferredTheme').value;
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme:dark)').matches);
  sample.style.colorScheme = dark ? 'dark' : 'light';
  const accent = document.getElementById('accentChoice');
  sample.style.setProperty('--sample-accent', ACCENTS[accent.value][dark ? 'dark' : 'light']);
  sample.lastElementChild.textContent = accent.selectedOptions[0].textContent;
}
let refreshFrame;
function scheduleInterfaceRefresh() {
  cancelAnimationFrame(refreshFrame);
  refreshFrame = requestAnimationFrame(refreshInterface);
}
for (const event of ['click','change','submit']) document.addEventListener(event, scheduleInterfaceRefresh);
document.addEventListener('DOMContentLoaded',refreshInterface);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',refreshInterface);

function buildRuleIndex() {
  const index = document.getElementById('rulesIndex');
  index.replaceChildren();
  const mobile = matchMedia('(max-width: 700px)');
  const sections = [];
  for (const block of document.querySelectorAll('#rulesBody .rule-block')) {
    const heading = block.querySelector('h3');
    const detail = document.createElement('details');
    detail.className = 'rule-section';
    const summary = document.createElement('summary');
    summary.textContent = heading.textContent;
    heading.remove();
    detail.append(summary,...block.childNodes);
    block.replaceWith(detail);
    const link = document.createElement('button');
    link.type = 'button';
    link.textContent = summary.textContent;
    link.onclick = () => { detail.open = true; summary.focus(); detail.scrollIntoView({block:'start'}); };
    index.append(link);
    sections.push(detail);
  }
  const sync = () => sections.forEach((section,i) => { section.open = !mobile.matches || i === 0; });
  sync();
  mobile.addEventListener('change',sync);
}
