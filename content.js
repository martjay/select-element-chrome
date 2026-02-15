let isActive = false;
let lastHighlightedElement = null;
const HIGHLIGHT_CLASS = 'element-selector-active-highlight';

// Create Toast Element
const toast = document.createElement('div');
toast.id = 'element-selector-toast';
toast.textContent = 'HTML Copied!';
document.body.appendChild(toast);

// Create Info Label Element
const infoLabel = document.createElement('div');
infoLabel.id = 'element-selector-label';
document.body.appendChild(infoLabel);

// Toggle Logic
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'toggle') {
    isActive = !isActive;
    if (isActive) {
      enableSelector();
    } else {
      disableSelector();
    }
    sendResponse({ isActive: isActive });
  }
});

function enableSelector() {
  document.addEventListener('mouseover', handleMouseOver, true);
  document.addEventListener('mouseout', handleMouseOut, true);
  document.addEventListener('contextmenu', handleContextMenu, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown, true);
  console.log('Element Selector: ON');
}

function disableSelector() {
  document.removeEventListener('mouseover', handleMouseOver, true);
  document.removeEventListener('mouseout', handleMouseOut, true);
  document.removeEventListener('contextmenu', handleContextMenu, true);
  document.removeEventListener('click', handleClick, true);
  document.removeEventListener('keydown', handleKeyDown, true);
  removeHighlight();
  hideInfoLabel();
  console.log('Element Selector: OFF');
}

function handleMouseOver(e) {
  if (!isActive) return;
  e.stopPropagation();
  
  // Don't highlight UI elements
  if (e.target.id === 'element-selector-toast' || e.target.id === 'element-selector-label') return;

  highlightElement(e.target);
}

function handleMouseOut(e) {
  if (!isActive) return;
  e.stopPropagation();
}

function highlightElement(element) {
  // Remove highlight from previous element
  if (lastHighlightedElement && lastHighlightedElement !== element) {
    lastHighlightedElement.classList.remove(HIGHLIGHT_CLASS);
  }

  element.classList.add(HIGHLIGHT_CLASS);
  lastHighlightedElement = element;
  updateInfoLabel(element);
}

function handleKeyDown(e) {
  if (!isActive || !lastHighlightedElement) return;

  if (e.key === 'ArrowUp') {
    e.preventDefault();
    e.stopPropagation();
    const parent = lastHighlightedElement.parentElement;
    if (parent && parent !== document.body && parent !== document.documentElement) {
      highlightElement(parent);
    } else if (parent === document.body) {
       highlightElement(parent);
    }
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    e.stopPropagation();
    const child = lastHighlightedElement.firstElementChild;
    if (child) {
      highlightElement(child);
    }
  } else if (e.key === 'Escape') {
      removeHighlight();
      hideInfoLabel();
  }
}

function updateInfoLabel(element) {
    const rect = element.getBoundingClientRect();
    let labelText = element.tagName.toLowerCase();
    if (element.id) {
        labelText += `#${element.id}`;
    }
    if (element.className && typeof element.className === 'string') {
        const classes = element.className.split(' ').filter(c => c !== HIGHLIGHT_CLASS).slice(0, 2).join('.');
        if (classes) labelText += `.${classes}`;
    }
    
    infoLabel.textContent = labelText;
    infoLabel.style.display = 'block';
    
    // Position the label
    const top = rect.top > 25 ? rect.top : rect.bottom + 5;
    infoLabel.style.top = `${top}px`;
    infoLabel.style.left = `${rect.left}px`;
}

function hideInfoLabel() {
    infoLabel.style.display = 'none';
}

function removeHighlight() {
  if (lastHighlightedElement) {
    lastHighlightedElement.classList.remove(HIGHLIGHT_CLASS);
    lastHighlightedElement = null;
  }
  hideInfoLabel();
}

function handleContextMenu(e) {
  if (!isActive) return;
  
  e.preventDefault();
  e.stopPropagation();

  copyElement(lastHighlightedElement || e.target);
}

function handleClick(e) {
  if (!isActive) return;
  
  e.preventDefault();
  e.stopPropagation();

  copyElement(lastHighlightedElement || e.target);
}

function copyElement(element) {
  const finalOutput = generateElementInfo(element);

  copyToClipboard(finalOutput);
  showToast();
  
  const originalTransition = element.style.transition;
  const originalOpacity = element.style.opacity;
  
  element.style.transition = 'opacity 0.1s';
  element.style.opacity = '0.5';
  setTimeout(() => {
    element.style.opacity = originalOpacity;
    element.style.transition = originalTransition;
  }, 100);
}

// 生成精简的元素信息
function generateElementInfo(element) {
  const lines = [];
  
  // 1. 元素标签和基本标识
  let elementDesc = element.tagName.toLowerCase();
  if (element.id) elementDesc += `#${element.id}`;
  if (element.className && typeof element.className === 'string') {
    const classes = element.className.split(' ').filter(c => c && c !== HIGHLIGHT_CLASS);
    if (classes.length) elementDesc += `.${classes.join('.')}`;
  }
  lines.push(`元素: ${elementDesc}`);
  
  // 2. CSS 选择器路径
  lines.push(`选择器: ${generateSelector(element)}`);
  
  // 3. 关键属性（排除 class、id、style）
  const skipAttrs = ['class', 'id', 'style'];
  const attrs = Array.from(element.attributes)
    .filter(a => !skipAttrs.includes(a.name) && !a.name.startsWith('on'))
    .map(a => `${a.name}="${a.value}"`)
    .slice(0, 5); // 最多5个属性
  if (attrs.length) {
    lines.push(`属性: ${attrs.join(', ')}`);
  }
  
  // 4. 文本内容（只取直接文本，不含子元素）
  const directText = Array.from(element.childNodes)
    .filter(n => n.nodeType === Node.TEXT_NODE)
    .map(n => n.textContent.trim())
    .filter(t => t)
    .join(' ')
    .slice(0, 100); // 最多100字符
  if (directText) {
    lines.push(`文本: "${directText}"`);
  }
  
  return lines.join('\n');
}

// 生成唯一的 CSS 选择器
function generateSelector(element) {
  if (element.id) {
    return `#${element.id}`;
  }
  
  const path = [];
  let current = element;
  
  while (current && current !== document.body && current !== document.documentElement) {
    let selector = current.tagName.toLowerCase();
    
    // 优先用 id
    if (current.id) {
      path.unshift(`#${current.id}`);
      break;
    }
    
    // 用 class 增加特异性
    if (current.className && typeof current.className === 'string') {
      const classes = current.className.split(' ').filter(c => c && c !== HIGHLIGHT_CLASS);
      if (classes.length) {
        selector += `.${classes.slice(0, 2).join('.')}`;
      }
    }
    
    // 如果有同级同类型元素，用 nth-of-type 区分
    const parent = current.parentElement;
    if (parent) {
      const sameTypeSiblings = Array.from(parent.children).filter(c => c.tagName === current.tagName);
      if (sameTypeSiblings.length > 1) {
        const index = sameTypeSiblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }
    
    path.unshift(selector);
    current = current.parentElement;
  }
  
  return path.join(' > ');
}

function copyToClipboard(text) {
  // navigator.clipboard 在非 HTTPS 页面不可用，使用备用方案
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => {
      console.log('HTML code copied to clipboard');
    }).catch(err => {
      console.error('Failed to copy: ', err);
      fallbackCopy(text);
    });
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '-9999px';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  
  try {
    document.execCommand('copy');
    console.log('HTML code copied to clipboard (fallback)');
  } catch (err) {
    console.error('Fallback copy failed: ', err);
  }
  
  document.body.removeChild(textarea);
}

function showToast() {
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 2000);
}
