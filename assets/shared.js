const $ = selector => document.querySelector(selector);
const $$ = selector => document.querySelectorAll(selector);
const byId = id => document.getElementById(id);
if (byId('arch-full') && new URLSearchParams(location.search).get('diagram') === 'full') {
  byId('arch-full').checked = true;
}
// Navigation and dialogs
const menu = $('#menu-toggle');
function toggleMenu(open) {
  $('.nav').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
}
menu.onclick = () => toggleMenu(!$('.nav').classList.contains('open'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('.nav.open')) {
    toggleMenu(false);
    menu.focus();
  }
});
$('#theme-toggle').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('roborsi-theme', root.dataset.theme); } catch {}
};

for (const dialog of $$('dialog')) {
  dialog.querySelector('.ol-x').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) dialog.close();
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });
}
for (const button of $$('[data-open]')) {
  button.onclick = () => {
    byId(button.dataset.open).showModal();
  };
}

// Clipboard API on localhost, with a selection fallback for remote HTTP previews.
async function copyText(source) {
  try {
    await navigator.clipboard.writeText(source.textContent);
    return true;
  } catch {
    // A preview can be on an insecure IP and the code can be inside a closed dialog.
    const field = document.createElement('textarea');
    field.value = source.textContent;
    field.readOnly = true;
    field.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
    ($('dialog[open]') || document.body).append(field);
    const focused = document.activeElement;
    field.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    if (copied) {
      field.remove();
      focused?.focus({preventScroll:true});
    } else {
      field.addEventListener('blur', () => field.remove(), { once:true });
    }
    return copied;
  }
}
let toastTimer;
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  const ok = await copyText(byId(button.dataset.copy));
  const toast = $('.toast');
  (button.closest('dialog') || document.body).append(toast);
  const yamlFile = button.id === 'copy-code' && button.textContent.includes('YAML') ? $('#download').download : null;
  const message = yamlFile ? 'YAML copied · Save as ' + yamlFile : 'Copied';
  toast.textContent = ok ? message : 'Text selected. Press Ctrl+C or ⌘C to copy.';
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 1700);
  if (ok) {
    const icon = button.querySelector('use');
    icon.setAttribute('href', '#check');
    button.classList.add('ok');
    setTimeout(() => {
      button.classList.remove('ok');
      icon.setAttribute('href', '#copy');
    }, 1500);
  }
});
