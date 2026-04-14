/**
 * PDF Text Extraction Utility
 * Extracts text from PDF files using pdf.js library
 * Note: This module uses browser APIs and should only be used in client-side code
 */

export interface PDFExtractionOptions {
    maxPages?: number
    includePageNumbers?: boolean
}

export interface PDFExtractionResult {
    text: string
    pageCount: number
    pageTexts: string[]
    error?: string
}

/**
 * Extract text from a PDF file
 * @param pdfFile - The PDF file to extract text from
 * @param options - Extraction options
 * @returns Promise with extracted text and metadata
 */
export async function extractTextFromPDF(
    pdfFile: Blob | File,
    options: PDFExtractionOptions = {}
): Promise<PDFExtractionResult> {
    const { maxPages = 50, includePageNumbers = false } = options

    try {
        // Dynamically import pdfjs only in browser context
        if (typeof window === 'undefined') {
            return {
                text: '',
                pageCount: 0,
                pageTexts: [],
                error: 'PDF extraction only available in browser environment',
            }
        }

        const pdfjsLib = await import('pdfjs-dist')

        // Set up the worker for pdf.js (required)
        pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

        // Read the PDF file as an array buffer
        const arrayBuffer = await pdfFile.arrayBuffer()

        // Load the PDF document
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

        const pageCount = Math.min(pdf.numPages, maxPages)
        const pageTexts: string[] = []
        let fullText = ''

        // Extract text from each page
        for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
            try {
                const page = await pdf.getPage(pageNumber)
                const textContent = await page.getTextContent()

                const pageText = textContent.items
                    .filter((item) => 'str' in item)
                    .map((item) => ('str' in item ? item.str : ''))
                    .join(' ')

                pageTexts.push(pageText)

                if (includePageNumbers) {
                    fullText += `\n--- Page ${pageNumber} ---\n${pageText}`
                } else {
                    fullText += `\n${pageText}`
                }
            } catch (pageError) {
                console.warn(`Error extracting page ${pageNumber}:`, pageError)
                pageTexts.push('')
            }
        }

        return {
            text: fullText.trim(),
            pageCount,
            pageTexts,
        }
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error during PDF extraction'
        return {
            text: '',
            pageCount: 0,
            pageTexts: [],
            error: `PDF extraction failed: ${errorMessage}`,
        }
    }
}

/**
 * Extract text from first N pages of a PDF
 * Useful for large PDFs where you only need the beginning
 */
export async function extractTextFromPDFPages(
    pdfFile: Blob | File,
    pageNumbers: number[]
): Promise<PDFExtractionResult> {
    try {
        if (typeof window === 'undefined') {
            return {
                text: '',
                pageCount: 0,
                pageTexts: [],
                error: 'PDF extraction only available in browser environment',
            }
        }

        const pdfjsLib = await import('pdfjs-dist')
        pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

        const arrayBuffer = await pdfFile.arrayBuffer()
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

        const pageTexts: string[] = []
        let fullText = ''

        for (const pageNumber of pageNumbers) {
            if (pageNumber > pdf.numPages || pageNumber < 1) continue

            try {
                const page = await pdf.getPage(pageNumber)
                const textContent = await page.getTextContent()

                const pageText = textContent.items
                    .filter((item) => 'str' in item)
                    .map((item) => ('str' in item ? item.str : ''))
                    .join(' ')

                pageTexts.push(pageText)
                fullText += `\n--- Page ${pageNumber} ---\n${pageText}`
            } catch (pageError) {
                console.warn(`Error extracting page ${pageNumber}:`, pageError)
            }
        }

        return {
            text: fullText.trim(),
            pageCount: pageNumbers.length,
            pageTexts,
        }
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        return {
            text: '',
            pageCount: 0,
            pageTexts: [],
            error: `PDF page extraction failed: ${errorMessage}`,
        }
    }
}

/**
 * Check if PDF extraction is supported in this browser
 */
export function isPDFExtractionSupported(): boolean {
    return typeof window !== 'undefined'
}
