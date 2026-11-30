/* ============================================================================
   Case API Service

   Communicates with the FastAPI backend (/api/cases and /api/witness/generate-preview)
   with MongoDB Atlas persistence, GridFS image streaming, and seamless offline/fallback support.
   ========================================================================= */

import { http } from './http'
import type { CaseRecord } from '@/features/investigation/types'

export interface ApiCasePayload {
  caseId: string
  firNumber: string
  title: string
  crimeType: string
  incidentDate: string
  incidentTime?: string | null
  location: string
  policeStation: string
  investigatingOfficer: string
  witnessName?: string | null
  witnessRelationship?: string | null
  notes?: string | null
  witnessDescription?: string | null
  matchedImageId?: string | null
  matchedImageUrl?: string | null
  matchedPrompt?: string | null
  matchMethod?: string | null
  matchScore?: number | null
  status?: string
  reconstructions?: Record<string, any>[]
}

export interface WitnessPreviewRequestPayload {
  caseId?: string
  firNumber?: string
  title: string
  crimeType: string
  incidentDate: string
  incidentTime?: string | null
  location: string
  policeStation: string
  investigatingOfficer?: string | null
  witnessName?: string | null
  witnessRelationship?: string | null
  notes?: string | null
  witnessDescription: string
}

export interface WitnessPreviewResponsePayload {
  success: boolean
  caseId: string
  reconstructionId: string
  imageId: string
  imageUrl: string
  title: string
  matchedPrompt: string
  matchMethod: string
  matchScore: number
  genderCategory?: string
  folderCode?: string
  status: string
  traits?: Record<string, string>
  caseDetails?: Record<string, any>
  message?: string
}

export const caseService = {
  /**
   * Save a newly registered case to the backend database.
   */
  async createCase(caseRecord: CaseRecord): Promise<ApiCasePayload> {
    const payload: ApiCasePayload = {
      caseId: caseRecord.caseId,
      firNumber: caseRecord.firNumber,
      title: caseRecord.title,
      crimeType: caseRecord.crimeType,
      incidentDate: caseRecord.incidentDate,
      incidentTime: caseRecord.incidentTime || null,
      location: caseRecord.location,
      policeStation: caseRecord.policeStation,
      investigatingOfficer: caseRecord.officerBadgeId || caseRecord.investigatingOfficer,
      witnessName: caseRecord.witnessName || null,
      witnessRelationship: caseRecord.witnessRelationship || null,
      notes: caseRecord.notes || null,
      status: 'open',
    }

    return http.post<ApiCasePayload>('/api/cases', payload)
  },

  /**
   * Retrieve a single case and its linked reconstructions and preview images.
   */
  async getCase(caseId: string): Promise<ApiCasePayload> {
    return http.get<ApiCasePayload>(`/api/cases/${encodeURIComponent(caseId)}`)
  },

  /**
   * Retrieve all registered cases from the backend.
   */
  async listCases(): Promise<ApiCasePayload[]> {
    return http.get<ApiCasePayload[]>('/api/cases')
  },

  /**
   * Submit case information and witness description to match against the reference library.
   */
  async generateWitnessPreview(
    payload: WitnessPreviewRequestPayload,
  ): Promise<WitnessPreviewResponsePayload> {
    return http.post<WitnessPreviewResponsePayload>('/api/witness/generate-preview', payload)
  },
}
