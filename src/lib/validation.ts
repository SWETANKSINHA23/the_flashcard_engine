/**
 * Validation utilities
 *
 * Centralised helpers used by API routes to validate incoming data
 * before touching the database or external APIs.
 */

// ─── Constants ────────────────────────────────────────────────────────────────

/** Maximum allowed PDF file size: 10 MB */
export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

/** Accepted MIME types for PDF uploads */
const ACCEPTED_PDF_MIME_TYPES = new Set([
  "application/pdf",
  "application/x-pdf",
  "application/acrobat",
  "application/vnd.pdf",
]);

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

// ─── PDF Validation ───────────────────────────────────────────────────────────

/**
 * Validates a File object from a multipart/form-data upload.
 *
 * Checks:
 *  1. File exists and is a File instance
 *  2. MIME type is one of the accepted PDF types
 *  3. File size does not exceed MAX_PDF_BYTES (10 MB)
 *  4. File has a non-empty name
 *
 * @param file - The File object from formData.get("file")
 */
export function validatePDF(file: unknown): ValidationResult {
  if (!file || !(file instanceof File)) {
    return { valid: false, error: "No file provided. Upload a PDF via the 'file' field." };
  }

  if (file.size === 0) {
    return { valid: false, error: "The uploaded file is empty." };
  }

  if (!ACCEPTED_PDF_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      error: `Invalid file type "${file.type}". Only PDF files are accepted.`,
    };
  }

  if (file.size > MAX_PDF_BYTES) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `File is too large (${sizeMB} MB). Maximum allowed size is 10 MB.`,
    };
  }

  if (!file.name || file.name.trim().length === 0) {
    return { valid: false, error: "File name is missing." };
  }

  return { valid: true };
}

// ─── Deck Title Validation ────────────────────────────────────────────────────

const DECK_TITLE_MIN = 2;
const DECK_TITLE_MAX = 100;

/**
 * Validates a deck title string.
 *
 * Checks:
 *  1. Must be a non-empty string
 *  2. At least DECK_TITLE_MIN characters (after trimming)
 *  3. At most DECK_TITLE_MAX characters (after trimming)
 *  4. Must not be purely whitespace
 *
 * @param title - The raw title value from the request
 */
export function validateDeckTitle(title: unknown): ValidationResult {
  if (typeof title !== "string") {
    return { valid: false, error: "Deck title must be a string." };
  }

  const trimmed = title.trim();

  if (trimmed.length === 0) {
    return { valid: false, error: "Deck title cannot be empty." };
  }

  if (trimmed.length < DECK_TITLE_MIN) {
    return {
      valid: false,
      error: `Deck title must be at least ${DECK_TITLE_MIN} characters long.`,
    };
  }

  if (trimmed.length > DECK_TITLE_MAX) {
    return {
      valid: false,
      error: `Deck title cannot exceed ${DECK_TITLE_MAX} characters (got ${trimmed.length}).`,
    };
  }

  return { valid: true };
}

// ─── Description Validation ───────────────────────────────────────────────────

const DECK_DESC_MAX = 500;

/**
 * Validates an optional deck description.
 * Accepts undefined/null (optional field) but enforces max length when present.
 */
export function validateDeckDescription(description: unknown): ValidationResult {
  if (description === undefined || description === null || description === "") {
    return { valid: true }; // optional field
  }

  if (typeof description !== "string") {
    return { valid: false, error: "Deck description must be a string." };
  }

  if (description.trim().length > DECK_DESC_MAX) {
    return {
      valid: false,
      error: `Deck description cannot exceed ${DECK_DESC_MAX} characters.`,
    };
  }

  return { valid: true };
}
