import { useNavigate } from 'react-router-dom'
import { useRef, useState } from 'react'
import { MarketingLayout } from '../components/layout/MarketingLayout'
import { HeroSection } from '../components/home/HeroSection'

import { AssistantPreview } from '../components/home/AssistantPreview'
import { HowItWorksSection } from '../components/home/HowItWorksSection'

/**
 * Primary Cinematic Dark homepage matching the exported Stitch design.
 */
export function HomePage({ section = 'home' }) {
  const navigate = useNavigate()
  const [prompt, setPrompt] = useState('')
  const [selectedDestinationId, setSelectedDestinationId] = useState('')
  const heroInputRef = useRef(null)

  const focusHeroPrompt = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => {
      heroInputRef.current?.focus()
    }, 250)
  }

  const handlePromptChange = (nextPrompt, destinationId = '') => {
    setPrompt(nextPrompt)
    setSelectedDestinationId(destinationId)
  }

  return (
    <MarketingLayout onGetStarted={() => section === "home" ? focusHeroPrompt() : navigate("/planner")}>
      {section === 'home' && <HeroSection
        inputRef={heroInputRef}
        prompt={prompt}
        selectedDestinationId={selectedDestinationId}
        onPromptChange={handlePromptChange}
      />}
      
      {section === "workspace" && <AssistantPreview />}
      {section === "how-it-works" && <HowItWorksSection onStartPlanning={() => navigate("/planner")} />}
    </MarketingLayout>
  )
}

