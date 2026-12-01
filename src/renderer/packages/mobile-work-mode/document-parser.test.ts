// @vitest-environment jsdom
import { translationResources, type TranslationKey } from '@chatbox/i18n'
import { createInstance } from 'i18next'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { capacitorDocumentParser } from './document-parser'

// The remote/Chatbox AI upload path (consent dialog + license) was removed; only the local
// OOXML parser (capacitorExecution.parseDocument) and the local PDF parser remain.
const mocks = vi.hoisted(() => ({ local: vi.fn(), pdf: vi.fn(), t: vi.fn() }))
vi.mock('./execution-service', () => ({ capacitorExecution: { parseDocument: mocks.local } }))
vi.mock('@/packages/pdf-parser', () => ({ parsePdfFileLocally: mocks.pdf }))
vi.mock('@/i18n', () => ({
  default: { t: mocks.t },
}))

const parse = (name: string, signal = new AbortController().signal) =>
  capacitorDocumentParser.parse(`input/${name}`, btoa('fixture'), signal)

beforeEach(() => {
  vi.resetAllMocks()
  mocks.t.mockImplementation((key: string, args?: Record<string, string>) =>
    key.replace(/{{(\w+)}}/g, (_, name: string) => args?.[name] ?? '')
  )
})

describe('mobile work document parsing', () => {
  it.each(['report.docx', 'table.xlsx', 'deck.pptx'])('parses %s locally', async (name) => {
    mocks.local.mockResolvedValue({ text: 'Local text', truncated: true })
    expect(await parse(name)).toEqual({ text: 'Local text', truncated: true })
    expect(mocks.local).toHaveBeenCalledWith(`input/${name}`, btoa('fixture'), expect.any(AbortSignal))
    expect(mocks.pdf).not.toHaveBeenCalled()
  })

  it('uses the existing PDF parser and bounds its result', async () => {
    mocks.pdf.mockResolvedValue('p'.repeat(100001))
    const signal = new AbortController().signal
    expect(await parse('REPORT.PDF', signal)).toEqual({ text: 'p'.repeat(100000), truncated: true })
    expect(mocks.pdf.mock.calls[0][0]).toMatchObject({ name: 'REPORT.PDF', type: 'application/pdf' })
    expect(mocks.pdf.mock.calls[0][1]).toEqual({ signal, failOnPageError: true })
  })

  // Legacy binary Office formats have no local parser and the former cloud upload fallback is gone,
  // so they now surface the generic "no readable text" error instead of being uploaded.
  it.each(['report.doc', 'table.xls', 'deck.ppt'])('rejects legacy Office upload %s without a parser', async (name) => {
    await expect(parse(name)).rejects.toThrow('No readable text was found in this file.')
    expect(mocks.local).not.toHaveBeenCalled()
    expect(mocks.pdf).not.toHaveBeenCalled()
  })

  it.each(['report.pdf', 'report.docx'])('rejects when %s local parsing fails', async (name) => {
    mocks.local.mockRejectedValue(new Error('Invalid archive'))
    mocks.pdf.mockRejectedValue(new Error('Invalid PDF'))
    await expect(parse(name)).rejects.toThrow('No readable text was found in this file.')
  })

  it.each(['report.pdf', 'report.docx'])('rejects when %s local parsing returns empty text', async (name) => {
    mocks.local.mockResolvedValue({ text: ' \n', truncated: false })
    mocks.pdf.mockResolvedValue('')
    await expect(parse(name)).rejects.toThrow('No readable text was found in this file.')
  })

  it.each([
    ['pdf_password_protected', 'This PDF is password-protected'],
    ['local_parser_file_too_large', 'Work Mode attachments must be 10 MB or smaller.'],
  ])('surfaces %s without parsing', async (code, message) => {
    mocks.pdf.mockRejectedValue(new Error(code))
    await expect(parse('report.pdf')).rejects.toThrow(message)
  })

  it('passes the attachment filename (hex upload prefix stripped) to the PDF parser', async () => {
    mocks.pdf.mockResolvedValue('pdf text')
    await parse('66696c653a31-42-report.pdf')
    expect(mocks.pdf.mock.calls[0][0]).toMatchObject({ name: '42-report.pdf' })
  })

  it('does not finish parsing when local work is cancelled mid-flight', async () => {
    const controller = new AbortController()
    mocks.pdf.mockImplementation(async () => {
      controller.abort()
      return ''
    })
    await expect(parse('report.pdf', controller.signal)).rejects.toThrow(/stopped|aborted/)
  })

  it('rejects unsupported formats before parsing', async () => {
    await expect(parse('archive.zip')).rejects.toThrow('Document parsing supports')
    expect(mocks.local).not.toHaveBeenCalled()
    expect(mocks.pdf).not.toHaveBeenCalled()
  })
})

describe('localized mobile document errors', () => {
  beforeEach(async () => {
    const instance = createInstance()
    await instance.init({ resources: translationResources, lng: 'zh-Hans', interpolation: { escapeValue: false } })
    mocks.t.mockImplementation((key: TranslationKey, args?: Record<string, string>) => instance.t(key, args ?? {}))
  })

  it('shows the supported document formats in Chinese', async () => {
    await expect(parse('archive.zip')).rejects.toThrow(
      '文档解析支持 PDF、Word (.doc/.docx)、Excel (.xls/.xlsx) 和 PowerPoint (.ppt/.pptx) 文件。'
    )
    expect(mocks.local).not.toHaveBeenCalled()
    expect(mocks.pdf).not.toHaveBeenCalled()
  })

  it('shows the interpolated size limit in Chinese for an oversized workspace file', async () => {
    await expect(
      capacitorDocumentParser.parse(
        'input/report.pdf',
        btoa('x'.repeat(10 * 1024 * 1024 + 1)),
        new AbortController().signal
      )
    ).rejects.toThrow('工作模式附件不能超过 10 MB。')
    expect(mocks.pdf).not.toHaveBeenCalled()
  })

  it.each([
    ['pdf_password_protected', '此 PDF 已加密，无法读取其内容。请移除密码后重新上传。'],
    ['local_parser_file_too_large', '工作模式附件不能超过 10 MB。'],
  ])('translates %s into an actionable Chinese error', async (code, message) => {
    mocks.pdf.mockRejectedValue(new Error(code))
    await expect(parse('report.pdf')).rejects.toThrow(message)
  })
})
