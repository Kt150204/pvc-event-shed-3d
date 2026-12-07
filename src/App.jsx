import { Suspense, lazy, useEffect, useState } from 'react'
import { HUD, Intro, Loader, Toast } from './ui/Interface'

const Experience = lazy(() => import('./scene/Experience'))

export default function App() {
  // fonts are used inside canvas textures (signage) — wait briefly for them
  const [fontsReady, setFontsReady] = useState(false)
  useEffect(() => {
    const done = () => setFontsReady(true)
    Promise.race([
      Promise.all([document.fonts.load('600 40px "Cormorant Garamond"'), document.fonts.load('italic 600 40px "Cormorant Garamond"'), document.fonts.load('500 20px "Jost"'), document.fonts.load('700 40px "Jost"')]),
      new Promise((r) => setTimeout(r, 1500)),
    ]).then(done, done)
  }, [])
  return (
    <>
      {fontsReady && (
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
      )}
      <div className="vignette" />
      <Intro />
      <HUD />
      <Loader />
      <Toast />
    </>
  )
}
