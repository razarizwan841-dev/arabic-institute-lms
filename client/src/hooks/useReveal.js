import { useEffect } from 'react'

const useReveal = (deps = []) => {
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    if (motionQuery.matches) {
      document.querySelectorAll('.reveal').forEach((element) => {
        element.classList.add('is-visible')
      })
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
          } else {
            entry.target.classList.remove('is-visible')
          }
        })
      },
      { threshold: 0.15 },
    )

    document.querySelectorAll('.reveal').forEach((element) => {
      observer.observe(element)
    })

    return () => observer.disconnect()
  }, deps)
}

export default useReveal
