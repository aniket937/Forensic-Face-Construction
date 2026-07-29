import { http, API_BASE_URL } from '@/services/http'
import { resolveDescription } from './traitPrompt'
import type { ResolvedDescription } from './traitPrompt'
import { deriveParameters } from '@/components/visual/head/headParameters'
import type { HeadParameters } from '@/components/visual/head/headParameters'
import type { TraitValues } from './traits'

/* ============================================================================
   Reconstruction service.

   Two implementations behind one interface:

     local  parametric generation in this bundle. What runs today.
     http   POSTs the structured prompt to FastAPI. What runs once the
            generation engine exists.

   `getReconstructionService()` picks between them from configuration, so
   turning the backend on is an environment variable rather than a refactor.
   No component imports either implementation directly.
   ========================================================================= */

export interface AnalysisRequest {
  traits: TraitValues
}

export interface AnalysisResponse {
  description: ResolvedDescription
  parameters: HeadParameters
  /** Share of the attribute set the officer supplied, 0-1. */
  completeness: number
}

export interface ReconstructionService {
  analyse(request: AnalysisRequest): Promise<AnalysisResponse>
}

/**
 * Simulated processing time.
 *
 * Not padding. The analysis sequence has to be legible, and a result that
 * returned in two milliseconds would flash past. Scaled by how much the
 * officer supplied, so a fuller description visibly takes longer to work
 * through.
 */
function processingDelay(supplied: number): number {
  return Math.min(1500, 500 + supplied * 26)
}

export const localReconstructionService: ReconstructionService = {
  async analyse({ traits }: AnalysisRequest): Promise<AnalysisResponse> {
    const description = resolveDescription(traits)
    const supplied = description.statedFields.length

    await new Promise((resolve) => setTimeout(resolve, processingDelay(supplied)))

    return {
      description,
      parameters: deriveParameters(description),
      completeness: supplied / (supplied + description.inferredFields.length),
    }
  },
}

/**
 * FastAPI-backed implementation.
 *
 * The endpoint receives the structured prompt rather than the raw form, and is
 * expected to return the same `AnalysisResponse` shape. The UI is already
 * written against it, so no component changes when this becomes the live path.
 */
export const httpReconstructionService: ReconstructionService = {
  analyse({ traits }: AnalysisRequest): Promise<AnalysisResponse> {
    const description = resolveDescription(traits)

    return http.post<AnalysisResponse>('/api/v1/reconstructions/analyse', {
      traits,
      resolved: description.resolved,
      prompt: description.prompt,
      seed: description.seed,
    })
  },
}

export function getReconstructionService(): ReconstructionService {
  return API_BASE_URL ? httpReconstructionService : localReconstructionService
}
