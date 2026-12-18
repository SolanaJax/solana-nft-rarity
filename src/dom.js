export const $ = (selector) => document.querySelector(selector)

export const el = (tag, { className, text, href } = {}, children = []) => {
  const node = document.createElement(tag)

  if (className) node.className = className
  if (text !== undefined) node.textContent = text

  if (href) {
    node.href = href
    node.target = '_blank'
    node.rel = 'noopener noreferrer'
  }

  node.append(...children)

  return node
}

export const setStatus = (selector, text, kind = '') => {
  const node = $(selector)

  node.textContent = text
  node.className = `status ${ kind }`
}

export const stored = (name) => {
  try {
    return localStorage.getItem(name)
  } catch {
    return null
  }
}

export const store = (name, value) => {
  try {
    if (value) localStorage.setItem(name, value)
    else localStorage.removeItem(name)
  } catch {}
}
