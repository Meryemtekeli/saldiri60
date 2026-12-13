import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

// Hafif iki dilli yapı: t('Türkçe', 'English') ya da t({ tr, en })
const LangCtx = createContext({ lang: 'tr', setLang: () => {}, t: (tr) => (typeof tr === 'object' ? tr.tr : tr) })

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem('lang') || 'tr' } catch { return 'tr' }
  })
  useEffect(() => {
    try { localStorage.setItem('lang', lang) } catch { /* depolama yoksa önemsiz */ }
    document.documentElement.lang = lang
  }, [lang])
  const t = useCallback((tr, en) => {
    if (tr && typeof tr === 'object') return tr[lang] ?? tr.tr
    return lang === 'en' && en != null ? en : tr
  }, [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, t])
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>
}

export const useLang = () => useContext(LangCtx)
