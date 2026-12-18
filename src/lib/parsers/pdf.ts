// NEIS에서 출력한 학생부 PDF에서 글자를 뽑습니다. (PRD 4.2)
// 브라우저 안에서만 처리하며 파일은 어디로도 보내지 않습니다. 스캔 이미지 PDF(글자 인식 필요)는 지원하지 않습니다.
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

interface TextItemLike {
  str: string
  transform: number[]
}

export class PdfTextError extends Error {}

export async function extractPdfText(file: File): Promise<{ text: string; pages: number }> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  let doc
  try {
    doc = await task.promise
  } catch (err) {
    await task.destroy()
    const msg = err instanceof Error ? err.message : ''
    if (/password/i.test(msg)) throw new PdfTextError('암호가 걸린 PDF입니다. 암호를 풀고 다시 저장한 PDF를 올려 주세요.')
    throw new PdfTextError('PDF 파일을 열지 못했습니다. 파일이 손상되지 않았는지 확인해 주세요.')
  }

  const pages: string[][] = []
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      pages.push(toLines(content.items.filter((i): i is TextItemLike & typeof i => 'str' in i)))
    }
  } finally {
    await task.destroy() // 메모리 정리
  }

  const lines = removeRepeatedHeaders(pages)
  const text = lines.join('\n')
  if (text.replace(/\s/g, '').length < 10 * pages.length)
    throw new PdfTextError(
      '이 PDF에서 글자를 거의 찾지 못했습니다. 스캔한 이미지 PDF는 지원하지 않습니다. NEIS에서 다시 PDF로 저장하거나, 내용을 복사해 붙여넣기로 넣어 주세요.',
    )
  return { text, pages: pages.length }
}

/** 같은 높이(y)에 있는 글자 조각을 한 줄로 모읍니다. */
function toLines(items: TextItemLike[]): string[] {
  const rows: { y: number; parts: { x: number; s: string }[] }[] = []
  for (const it of items) {
    if (!it.str.trim()) continue
    const x = it.transform[4]
    const y = it.transform[5]
    let row = rows.find((r) => Math.abs(r.y - y) < 3)
    if (!row) rows.push((row = { y, parts: [] }))
    row.parts.push({ x, s: it.str })
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((r) =>
      r.parts
        .sort((a, b) => a.x - b.x)
        .map((p) => p.s)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
}

/** 모든 쪽 위·아래에 반복되는 머리글·바닥글(학교명, 학번·성명, 출력일 등)을 지웁니다. */
function removeRepeatedHeaders(pages: string[][]): string[] {
  if (pages.length < 2) return pages.flat()
  const count = new Map<string, number>()
  for (const lines of pages) for (const l of new Set(lines)) count.set(l, (count.get(l) ?? 0) + 1)
  const threshold = Math.max(2, Math.ceil(pages.length * 0.6))
  const repeated = new Set([...count].filter(([l, n]) => n >= threshold && l.length < 80).map(([l]) => l))
  return pages.flat().filter((l) => !repeated.has(l))
}
