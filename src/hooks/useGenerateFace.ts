import { useState } from 'react'

export function useGenerateFace() {
  const [isGenerating, setIsGenerating] = useState(false)
  const [faceImage, setFaceImage] = useState<string | null>(null)

  const generateFace = async () => {
    setIsGenerating(true)
    try {
      const res = await fetch('/api/generate-face', { method: 'POST' })
      if (!res.ok) throw new Error('Failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      setFaceImage(url)
      // Update the prototype image
      window.dispatchEvent(new Event('face-generated'))
    } catch (e) {
      console.error(e)
    } finally {
      setIsGenerating(false)
    }
  }

  return { generateFace, isGenerating, faceImage }
}
