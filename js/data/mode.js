import {CONFIG} from '../../config.js'
// The one switch between the two editions: an empty server address means this device only.
// Output: boolean. Read at call time so tests can change CONFIG.
export const isLocal=()=>!CONFIG.url
