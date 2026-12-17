import { useRef, useState } from 'react'
import { MarketingLayout } from '../components/layout/MarketingLayout'
import { HeroSection } from '../components/home/HeroSection'
import { DestinationsBento } from '../components/home/DestinationsBento'
import { AssistantPreview } from '../components/home/AssistantPreview'
import { HowItWorksSection } from '../components/home/HowItWorksSection'

/**
 * Primary Cinematic Dark homepage matching the exported Stitch design.
 */
export function HomePage() {
    const [prompt, setPrompt] = useState('')
    const [selectedDestinationId, setSelectedDestinationId] = useState('')
    const heroInputRef = useRef(null)

    const focusHeroPrompt = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' })
        setTimeout(() => {
            heroInputRef.current?.focus()
        }, 250)
    }

    const handleSelectDestination = (destinationPrompt, destinationId = '') => {
        setPrompt(destinationPrompt)
        setSelectedDestinationId(destinationId)
        focusHeroPrompt()
    }

    const handlePromptChange = (nextPrompt, destinationId = '') => {
        setPrompt(nextPrompt)
        setSelectedDestinationId(destinationId)
    }

    return (
        <MarketingLayout onGetStarted={focusHeroPrompt}>
            <HeroSection
                inputRef={heroInputRef}
                prompt={prompt}
                selectedDestinationId={selectedDestinationId}
                onPromptChange={handlePromptChange}
            />
            <DestinationsBento onSelectDestination={handleSelectDestination} />
            <AssistantPreview />
            <HowItWorksSection onStartPlanning={focusHeroPrompt} />
        </MarketingLayout>
    )
}
