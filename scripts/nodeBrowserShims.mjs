/* ============================================================================
   Minimal browser shims for running three.js exporters under Node.

   `GLTFExporter` is written for the browser and reaches for `FileReader` when
   it turns its internal `Blob` into an `ArrayBuffer`. Node has `Blob` but not
   `FileReader`, so this supplies just enough of one.

   Only the two read methods the exporter actually calls are implemented —
   a fuller shim would be dead code.
   ========================================================================= */

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReaderShim {
    constructor() {
      this.result = null
      this.onloadend = null
      this.onerror = null
    }

    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buffer) => {
          this.result = buffer
          this.onloadend?.()
        })
        .catch((error) => this.onerror?.(error))
    }

    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buffer) => {
          const base64 = Buffer.from(buffer).toString('base64')
          this.result = `data:${blob.type || 'application/octet-stream'};base64,${base64}`
          this.onloadend?.()
        })
        .catch((error) => this.onerror?.(error))
    }
  }
}
