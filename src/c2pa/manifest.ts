/**
 * The Content Credentials (C2PA) manifest Dcaption AI writes into an exported MP4.
 *
 * It records that the video was opened (the source clip, as a parentOf ingredient) and edited
 * with Dcaption AI, what was done to it, and — when the export uses an AI-generated voice or dub —
 * an edit whose digitalSourceType is `trainedAlgorithmicMedia`, which is how C2PA viewers label
 * AI content. Nothing about the person or device is included.
 */

export const IPTC = {
  trainedAlgorithmicMedia: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
  composite: 'http://cv.iptc.org/newscodes/digitalsourcetype/composite',
  compositeWithTrainedAlgorithmicMedia: 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia',
} as const

export const CUSTOM_ASSERTION = 'org.Dcaption AI.export'
const AGENT = { name: 'Dcaption AI' }
const SOURCE_INGREDIENT = 'source-video'

export interface ProvenanceInfo {
  /** Output file name. */
  title: string
  /** Original upload (file name + MIME), recorded as the parent ingredient. */
  source?: { name: string; type: string } | null
  /** Captions burned into the picture. */
  captions: boolean
  /** Silences / fillers / words removed. */
  cuts: boolean
  /** AI voice or dub in the audio track. */
  aiVoice: boolean
  /** Other AI-assisted steps (transcription, translation…), named for the record. */
  aiAssisted?: string[]
}

export interface ManifestPlan {
  definition: Record<string, unknown>
  ingredient: Record<string, unknown> | null
}

export function buildManifest(info: ProvenanceInfo): ManifestPlan {
  const actions: Record<string, unknown>[] = []
  if (info.source) actions.push({ action: 'c2pa.opened', parameters: { ingredientIds: [SOURCE_INGREDIENT] }, softwareAgent: AGENT })
  else {
    const digitalSourceType = info.aiVoice ? IPTC.compositeWithTrainedAlgorithmicMedia : IPTC.composite
    actions.push({ action: 'c2pa.created', digitalSourceType, softwareAgent: AGENT })
  }
  if (info.captions) actions.push({ action: 'c2pa.edited', description: 'Captions added with Dcaption AI', softwareAgent: AGENT })
  if (info.cuts) actions.push({ action: 'c2pa.edited', description: 'Silences, filler words or takes removed', softwareAgent: AGENT })
  if (info.aiVoice) {
    actions.push({
      action: 'c2pa.edited',
      description: 'AI-generated voice / dubbing',
      digitalSourceType: IPTC.trainedAlgorithmicMedia,
      softwareAgent: AGENT,
    })
  }
  const definition = {
    claim_generator_info: [AGENT],
    title: info.title.slice(0, 200),
    format: 'video/mp4',
    assertions: [
      { label: 'c2pa.actions.v2', data: { actions } },
      {
        label: CUSTOM_ASSERTION,
        data: {
          editedWith: 'Dcaption AI',
          url: 'https://github.com/aniruddhaadak80/Dcaption AI',
          captions: info.captions,
          aiVoice: info.aiVoice,
          aiAssisted: (info.aiAssisted ?? []).slice(0, 10),
          signer: 'self-issued (not a trusted certificate authority)',
        },
      },
    ],
  }
  const ingredient = info.source
    ? { title: info.source.name.slice(0, 200), format: info.source.type || 'video/mp4', relationship: 'parentOf', instance_id: SOURCE_INGREDIENT }
    : null
  return { definition, ingredient }
}
