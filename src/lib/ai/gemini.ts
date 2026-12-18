// Gemini (Google 공식 SDK). 브라우저에서 직접 호출합니다.
import { GoogleGenAI } from '@google/genai'
import type { ProviderFn } from './types'
import { AiError } from './types'

export const callGemini: ProviderFn = async ({ apiKey, model }, req) => {
  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model,
    contents: req.prompt,
    config: {
      systemInstruction: req.system,
      maxOutputTokens: req.maxTokens ?? 16000,
      ...(req.schema ? { responseMimeType: 'application/json', responseJsonSchema: req.schema } : {}),
    },
  })

  const text = response.text
  if (!text) {
    const reason = response.candidates?.[0]?.finishReason ?? response.promptFeedback?.blockReason
    throw new AiError('gemini', 'refusal', `Gemini가 답을 주지 않았습니다(${reason ?? '이유 없음'}). 학생부 내용 중 민감한 표현이 있는지 확인하고 다시 시도해 주세요.`)
  }
  return text
}
