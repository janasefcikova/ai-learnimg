// pdf-parse must be imported from its lib entry (the package index reads a debug file on import).
declare module 'pdf-parse/lib/pdf-parse.js' {
  import pdf from 'pdf-parse'
  export default pdf
}
